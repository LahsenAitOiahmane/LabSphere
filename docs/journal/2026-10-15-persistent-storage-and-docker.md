# Persistent storage, Docker and journaling policy

Date: 2026-10-15 (Africa/Casablanca).
Status: storage and Docker bootstrap completed and verified. User-initiated
Ubuntu reboot and post-reboot verification remain pending.

## User-reported execution

The user ran `sudo apt update` and `sudo apt upgrade`, refreshing package indexes
and upgrading installed Ubuntu packages. Output warns about user sessions using
old binaries; this does not indicate a failed upgrade. A later live check confirms
`/var/run/reboot-required` exists. No VM reboot has been performed by the assistant.

User then ran these diagnostics as root:

```bash
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS
df -hT
free -h
command -v docker || echo "Docker not installed"
```

Results: sda is the 64-GiB OS disk; sda1 is root ext4, with boot/EFI partitions.
sdb1 is a 32-GiB temporary ext4 disk at /mnt. sdc is the new 128-GiB managed data
disk, with no partitions or filesystem shown. OS root has about 59 GiB free.
RAM is about 15 GiB usable, 14 GiB available; no swap. Docker is not installed.
Do not put database or document persistence on Azure's temporary /mnt disk.

## Assistant preflight commands actually executed

SSH uses BatchMode, IdentitiesOnly, StrictHostKeyChecking=yes and a 10-second
connection timeout, with the existing local key and known VM public IP.
Remote read-only commands:

```bash
id -un
lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS
sudo -n wipefs -n /dev/sdc
test -e /var/run/reboot-required && cat /var/run/reboot-required
command -v docker
ls -l /dev/disk/azure/scsi1/
sudo -n blockdev --getsize64 /dev/sdc
lsblk -nrpo NAME,TYPE,FSTYPE,MOUNTPOINTS /dev/sdc
dpkg-query -W docker-ce docker.io containerd.io containerd runc
sudo -n systemctl is-active docker containerd
```

Purpose: verify identity, exact data-disk mapping/size, filesystem signatures,
mounts, package/service state and reboot need before any storage write.
Results: azureuser; LUN 0 symlink resolves to /dev/sdc; size 137438953472 bytes;
no signature/partition/mount; Docker/containerd inactive; restart required.
The package metadata display in the shell probe was not reliable enough to
establish installed package state; the bootstrap performs its own exact check.

## Configuration and executed command record

The versioned executable runbook is
`infra/scripts/bootstrap-azure-dev.sh`. It was transferred with scp to the VM,
passed `bash -n`, and was executed through SSH after the above verification:

```bash
sudo bash /tmp/labsphere-bootstrap-2026-10-15.sh --initialize-verified-empty-lun0
```

This is a first-use script, not a rerunnable maintenance tool. It refuses an
existing filesystem/partition, a size other than 128 GiB, populated runtime
directories, installed conflicting packages or existing Docker/fstab settings.

| Commands / configuration | Purpose |
|---|---|
| apt-get update; install ca-certificates curl git parted | trusted repository access, tools and disk partitioner |
| parted mklabel gpt/mkpart; partprobe; udevadm settle | initialize only the verified empty LUN 0 disk |
| mkfs.ext4 -L labsphere-data; blkid | filesystem and stable UUID |
| backup /etc/fstab; add UUID mount; mount | persist /srv/labsphere across boots |
| create docker/containerd/volumes/config/backups/deploy directories | organize runtime and business storage |
| bind /srv/labsphere/docker to /var/lib/docker | keep Docker volumes/runtime files on managed data disk |
| bind /srv/labsphere/containerd to /var/lib/containerd | persist containerd image store on managed data disk too |
| Docker/containerd systemd drop-ins | require all mounts and refuse service startup when mounts are missing |
| /etc/docker/daemon.json | json-file rotation: 10m per log, 3 files per container |
| Docker official signed apt repository | install supported Docker Engine, CLI, containerd, Buildx and Compose plugin |
| systemctl enable --now containerd docker | start services and enable automatic startup |
| hello-world; compose/buildx versions; docker info; findmnt --verify | verify engine, plugins, paths and mount configuration |

The script preserves the default Docker and containerd paths through bind mounts,
so image storage is independent of Docker's image-store implementation. No public
ports, NSG rules, cloud resources, VM identities or Docker-group privileges are
changed. Docker commands continue to use sudo for azureuser.

## Documentation policy added

Root `AGENTS.md` records the user's mandatory journal rule for all subsequent
repository tasks. A separate VM creation journal backfills portal configuration,
initial SSH repair, pricing and cleanup notes. This journal covers current setup.

The built-in apply_patch process initially could not write because the Windows
CodexSandboxUsers group had read-only access. New docs/journal and infra/scripts
directories and the new AGENTS.md file received narrowly scoped Modify access
for that existing group; apply_patch then succeeded. No private-key ACL was
relaxed. Local commands used New-Item, Get-Acl, FileSystemAccessRule and Set-Acl.

## Cost impact

Formatting/mounting the already-provisioned disk and installing free software add
no new Azure resource SKU. Existing VM/disks/IP continue to incur their normal
charges; package/image downloads can consume network usage. Portal compute quote
is USD 0.192/hour in East US, or USD 140.16 for 730 hours, excluding other charges.
Actual billing was not queried. No paid monitoring or registry service enabled.

## Rollback and recovery

Formatting an empty disk creates a new filesystem; it cannot restore preexisting
data. The disk was checked before this destructive initialization. Never reformat
it after the setup. Script failures require reviewing completed steps, not forcing
a rerun. fstab has a timestamped backup on the VM. To undo mount configuration,
stop Docker/containerd, verify no workloads are active, unmount runtime bind mounts
then the data mount, restore the specific pre-change fstab backup, and remove the
two storage drop-ins after inspection. Do not detach/delete the disk while in use.
No automatic rollback deletes data. No VM reboot or disk deletion is performed.

## Validation and next steps

The bootstrap finished with exit code 0. Actual results:

| Check | Result |
|---|---|
| New data partition | /dev/sdc1, ext4, label labsphere-data |
| Filesystem UUID | de6d126c-6013-4bca-a6a2-a04ce398016d |
| Persistent mount | /srv/labsphere from /dev/sdc1 |
| Docker runtime bind | /var/lib/docker from /dev/sdc1[/docker] |
| containerd runtime bind | /var/lib/containerd from /dev/sdc1[/containerd] |
| Free space | about 120 GiB available (filesystem size about 126 GiB) |
| Docker Engine and CLI | 29.9.1 |
| containerd package | 2.4.2-2~ubuntu.24.04~noble |
| Compose plugin | v5.6.0 |
| Buildx | v0.38.0 |
| Docker/containerd state | both active and enabled |
| Mount dependencies | both services require all three mount points; conditions satisfied |
| Container execution | `docker run --rm hello-world` passed |
| Smoke image digest | sha256:11a3eb1597e864c51b3f56733cb2e8a90bf0c284bfc05f9444d81c558bc848aa |
| Containers after test | no remaining containers |
| Log rotation | json-file, max-size 10m, max-file 3 |
| fstab validation | success, no errors or warnings |
| Original fstab backup | /etc/fstab.labsphere-before-20261015T094107Z |
| Deployment directory | /srv/labsphere/deploy, azureuser:azureuser, mode 0750 |
| Config/backups | root:root, mode 0750 |
| VM reboot | required by Ubuntu; not performed |

Post-install read-only commands actually executed:

```bash
for path in /srv/labsphere /var/lib/docker /var/lib/containerd; do
  findmnt -no SOURCE,FSTYPE,TARGET --target "$path"
done
sudo systemctl is-active docker containerd
sudo systemctl is-enabled docker containerd
sudo systemctl show docker containerd -p Id -p RequiresMountsFor -p ConditionResult
sudo docker version --format 'Client={{.Client.Version}} Server={{.Server.Version}}'
sudo docker compose version
sudo docker buildx version
sudo docker ps -a
sudo cat /etc/docker/daemon.json
df -h /srv/labsphere /var/lib/docker /var/lib/containerd
ls -ld /srv/labsphere/deploy /srv/labsphere/config /srv/labsphere/backups
sudo findmnt --verify
```

The initial script's display-only multi-path findmnt invocation returned no output;
the independent per-path checks above proved the mounts. The saved script now loops
over paths and is syntax-checked again, without rerunning initialization.

No data was deleted: the verified empty managed disk was partitioned/formatted.
No reboot, application deployment, backup service or NSG change was performed.
Next, the user can run `sudo reboot`; after reconnecting, verify mounts and Docker
before deploying business data. Then configure Compose dependencies, TLS, backup/
restore, budget alerts and release pipelines. The hello-world image remains cached
and can be removed later if desired; its test container was automatically removed.

## Repository verification

`git diff --check` passed for tracked changes. Newly added AGENTS.md, journal
files and bootstrap script were inspected for existence; final script syntax
was checked with bash. No commit, push or PR was created.

## Sources

- [Azure Linux managed-disk setup](https://learn.microsoft.com/en-us/azure/virtual-machines/linux/attach-disk-portal)
- [Docker official Ubuntu installation](https://docs.docker.com/engine/install/ubuntu/)
