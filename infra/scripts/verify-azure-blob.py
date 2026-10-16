#!/usr/bin/env python3
"""VM-only Blob smoke test. Tokens stay in memory; writes require --write-test."""
import argparse
import hashlib
import json
import re
import sys
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class ProbeError(Exception):
    pass


def safe_code(raw):
    try:
        code = ET.fromstring(raw).findtext('Code') or 'Unknown'
    except ET.ParseError:
        code = 'Unknown'
    return code if re.fullmatch(r'[A-Za-z0-9_]+', code) else 'Unknown'


class BlobProbe:
    def __init__(self):
        self.opener = build_opener(ProxyHandler({}), NoRedirect())
        self.token = None

    def token_from_imds(self):
        query = urlencode({'api-version': '2018-02-01', 'resource': 'https://storage.azure.com/'})
        req = Request('http://169.254.169.254/metadata/identity/oauth2/token?' + query,
                      headers={'Metadata': 'true'})
        try:
            with self.opener.open(req, timeout=15) as response:
                data = json.load(response)
        except (HTTPError, URLError, TimeoutError, ValueError) as error:
            raise ProbeError('IMDS token acquisition failed; token/response suppressed') from None
        self.token = data.get('access_token')
        if not self.token:
            raise ProbeError('IMDS did not return an access token')
        print('managed_identity_token=obtained (not printed or persisted)', flush=True)

    def request(self, method, url, *, data=None, extra=None, authenticated=True):
        headers = {'x-ms-version': '2023-11-03',
                   'x-ms-date': datetime.now(timezone.utc).strftime('%a, %d %b %Y %H:%M:%S GMT')}
        if authenticated:
            headers['Authorization'] = 'Bearer ' + self.token
        if extra:
            headers.update(extra)
        req = Request(url, data=data, headers=headers, method=method)
        try:
            with self.opener.open(req, timeout=30) as response:
                return response.status, response.headers, response.read()
        except HTTPError as error:
            return error.code, error.headers, error.read(8192)
        except (URLError, TimeoutError):
            raise ProbeError('Blob request network/TLS failure (details suppressed)') from None


def require(result, expected, stage):
    status, headers, body = result
    if status not in expected:
        code = headers.get('x-ms-error-code') or safe_code(body)
        raise ProbeError(f'{stage}: HTTP {status}, code={code}, request_id={headers.get("x-ms-request-id", "none")}')
    return headers, body


def run(account, container, write_test):
    probe = BlobProbe()
    probe.token_from_imds()
    endpoint = f'https://{account}.blob.core.windows.net'
    container_url = endpoint + '/' + container
    require(probe.request('HEAD', container_url + '?restype=container'), {200}, 'container_access')
    print('container_access=passed', flush=True)
    if not write_test:
        print('read_only_probe=passed (no blob written)', flush=True)
        return

    nonce = uuid.uuid4().hex
    blob_name = f'_verification/labsphere-{nonce}.txt'
    blob_url = container_url + '/' + quote(blob_name, safe='/')
    payload = json.dumps({'purpose': 'LabSphere synthetic storage verification',
                          'nonce': nonce, 'created_at': datetime.now(timezone.utc).isoformat()}).encode()
    digest = hashlib.sha256(payload).hexdigest()
    created = False
    version_id = None
    etag = None
    cleanup_ok = False
    print(f'test_blob={blob_name} bytes={len(payload)}', flush=True)
    try:
        headers, _ = require(probe.request('PUT', blob_url, data=payload, extra={
            'x-ms-blob-type': 'BlockBlob', 'Content-Type': 'text/plain; charset=utf-8',
            'x-ms-meta-sha256': digest, 'If-None-Match': '*'}), {201}, 'upload')
        created = True
        version_id = headers.get('x-ms-version-id')
        etag = headers.get('ETag')
        print('upload=passed', flush=True)
        headers, downloaded = require(probe.request('GET', blob_url), {200}, 'download')
        if hashlib.sha256(downloaded).hexdigest() != digest or headers.get('x-ms-meta-sha256') != digest:
            raise ProbeError('download hash or metadata mismatch')
        print('download_sha256=passed sha256=' + digest, flush=True)
        if not version_id:
            raise ProbeError('No x-ms-version-id returned; blob versioning is not confirmed')
        version_url = blob_url + '?' + urlencode({'versionid': version_id})
        _, historical = require(probe.request('GET', version_url), {200}, 'version_read')
        if historical != payload:
            raise ProbeError('versioned download mismatch')
        print('version_read=passed version_id=' + version_id, flush=True)
        status, _, _ = probe.request('GET', blob_url, authenticated=False)
        if status not in (401, 403, 404):
            raise ProbeError(f'anonymous access was not denied: HTTP {status}')
        print(f'anonymous_read=denied HTTP {status}', flush=True)
    finally:
        if created:
            try:
                conditional = {'If-Match': etag} if etag else {}
                require(probe.request('DELETE', blob_url, extra=conditional), {202}, 'delete_test_current')
                print('delete_test_current=passed', flush=True)
                if version_id:
                    # Deleting history is a separate permission from deleting a
                    # current blob. Do not broaden the VM role or bypass retention.
                    print('retained_test_version_id=' + version_id, flush=True)
                    print('history_cleanup=deferred to an authorized version-retention policy', flush=True)
                status, _, _ = probe.request('GET', blob_url)
                if status != 404:
                    raise ProbeError(f'test blob still readable after delete: HTTP {status}')
                cleanup_ok = True
            except ProbeError as error:
                print('cleanup_failed=' + str(error), flush=True)
        if created and not cleanup_ok:
            raise ProbeError('Cleanup incomplete; inspect only the named synthetic test blob')
    print('BLOB_VERIFICATION_PASSED (current test blob deleted; history retained)', flush=True)


def inspect_test_blob(account, container, blob_name):
    probe = BlobProbe()
    probe.token_from_imds()
    base_url = f'https://{account}.blob.core.windows.net/{container}'
    status, _, _ = probe.request('GET', base_url + '/' + quote(blob_name, safe='/'))
    print(f'test_current_get_http={status}', flush=True)
    query = urlencode({'restype': 'container', 'comp': 'list', 'prefix': blob_name,
                       'include': 'versions,deleted,snapshots'})
    _, body = require(probe.request('GET', base_url + '?' + query), {200}, 'inspect_test_versions')
    root = ET.fromstring(body)
    fields = ('Name', 'VersionId', 'Snapshot', 'Deleted', 'IsCurrentVersion',
              'Properties/Content-Length', 'Properties/DeletionTime',
              'Properties/RemainingRetentionDays')
    records = [{field: blob.findtext(field) for field in fields if blob.findtext(field) is not None}
               for blob in root.findall('./Blobs/Blob') if blob.findtext('Name') == blob_name]
    print('test_retained_records=' + json.dumps(records, sort_keys=True), flush=True)
    if root.findtext('NextMarker'):
        raise ProbeError('Unexpected pagination for the exact synthetic object; inspect manually')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--account', required=True)
    parser.add_argument('--container', default='documents')
    parser.add_argument('--write-test', action='store_true')
    parser.add_argument('--inspect-test-blob')
    args = parser.parse_args()
    if not re.fullmatch(r'[a-z0-9]{3,24}', args.account):
        parser.error('account must be a valid Azure public-cloud storage account name')
    if not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{1,61})[a-z0-9]', args.container):
        parser.error('container must be a valid lowercase container name')
    try:
        if args.inspect_test_blob:
            if args.write_test or not re.fullmatch(r'_verification/labsphere-[0-9a-f]{32}\.txt', args.inspect_test_blob):
                parser.error('inspect mode is read-only and restricted to a synthetic test name')
            inspect_test_blob(args.account, args.container, args.inspect_test_blob)
        else:
            run(args.account, args.container, args.write_test)
    except ProbeError as error:
        print('BLOB_VERIFICATION_FAILED: ' + str(error), file=sys.stderr, flush=True)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
