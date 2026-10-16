#!/usr/bin/env bash
# First-use initialization only. Refuses an existing filesystem or populated host.
# Requires a verified new 128-GiB managed disk at Azure SCSI LUN 0.
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || die 'Run as root.'
[[ ${1:-} == --initialize-verified-empty-lun0 ]] || die 'Explicit initialization flag required.'
. /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 ]] || die 'Expected Ubuntu 24.04.'

data_link=/dev/disk/azure/scsi1/lun0
data_disk=$(readlink -f "$data_link")
[[ -b $data_disk ]] || die 'Azure LUN 0 is absent.'
[[ $(blockdev --getsize64 "$data_disk") == 137438953472 ]] || die 'Expected exactly 128 GiB.'
[[ $(lsblk -nrpo NAME "$data_disk" | wc -l) -eq 1 ]] || die 'Disk already has child devices.'
[[ -z $(wipefs -n "$data_disk") ]] || die 'Disk has a filesystem or partition signature.'
[[ -z $(lsblk -nro MOUNTPOINTS "$data_disk" | tr -d '[:space:]') ]] || die 'Disk is mounted.'
if [[ -e /srv/labsphere ]]; then
    [[ -d /srv/labsphere && -z $(ls -A /srv/labsphere) ]] || die '/srv/labsphere is not empty.'
fi
! grep -q '/srv/labsphere' /etc/fstab || die 'An existing LabSphere fstab entry needs review.'
for directory in /var/lib/docker /var/lib/containerd; do
    [[ ! -d $directory || -z $(ls -A "$directory") ]] || die "$directory contains existing data."
done
for package in docker.io docker-compose docker-compose-v2 podman-docker containerd runc docker-ce containerd.io; do
    if dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -qx 'install ok installed'; then
        die "$package is already installed; review before bootstrapping."
    fi
done
[[ ! -e /etc/docker/daemon.json ]] || die 'An existing Docker configuration needs review.'

printf 'Initializing verified empty managed disk: %s\n' "$data_disk"
apt-get update
apt-get install -y ca-certificates curl git parted
parted --script "$data_disk" mklabel gpt mkpart primary ext4 1MiB 100%
partprobe "$data_disk"
udevadm settle
data_partition="${data_disk}1"
[[ -b $data_partition ]] || die 'New data partition did not appear.'
mkfs.ext4 -L labsphere-data "$data_partition"
data_uuid=$(blkid -s UUID -o value "$data_partition")
[[ -n $data_uuid ]] || die 'Filesystem UUID is missing.'

fstab_backup="/etc/fstab.labsphere-before-$(date -u +%Y%m%dT%H%M%SZ)"
cp -a /etc/fstab "$fstab_backup"
install -d -m 0755 /srv/labsphere
printf '\n# LabSphere persistent managed data disk\nUUID=%s /srv/labsphere ext4 defaults,nofail 0 2\n' "$data_uuid" >> /etc/fstab
systemctl daemon-reload
mount /srv/labsphere
mountpoint -q /srv/labsphere || die 'Persistent mount failed.'
install -d -m 0755 /srv/labsphere/docker /srv/labsphere/containerd /var/lib/docker /var/lib/containerd
install -d -m 0750 /srv/labsphere/volumes /srv/labsphere/config /srv/labsphere/backups
install -d -o azureuser -g azureuser -m 0750 /srv/labsphere/deploy
printf '/srv/labsphere/docker /var/lib/docker none bind,nofail,x-systemd.requires-mounts-for=/srv/labsphere 0 0\n' >> /etc/fstab
printf '/srv/labsphere/containerd /var/lib/containerd none bind,nofail,x-systemd.requires-mounts-for=/srv/labsphere 0 0\n' >> /etc/fstab
systemctl daemon-reload
mount /var/lib/docker
mount /var/lib/containerd
mountpoint -q /var/lib/docker && mountpoint -q /var/lib/containerd || die 'Runtime bind mount failed.'

install -d -m 0755 /etc/systemd/system/docker.service.d /etc/systemd/system/containerd.service.d /etc/docker
for service in docker containerd; do
    printf '[Unit]\nRequiresMountsFor=/srv/labsphere /var/lib/docker /var/lib/containerd\nConditionPathIsMountPoint=/srv/labsphere\nConditionPathIsMountPoint=/var/lib/docker\nConditionPathIsMountPoint=/var/lib/containerd\n' > "/etc/systemd/system/${service}.service.d/labsphere-storage.conf"
done
printf '{\n  "log-driver": "json-file",\n  "log-opts": {"max-size": "10m", "max-file": "3"}\n}\n' > /etc/docker/daemon.json

install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
printf 'Types: deb\nURIs: https://download.docker.com/linux/ubuntu\nSuites: noble\nComponents: stable\nArchitectures: amd64\nSigned-By: /etc/apt/keyrings/docker.asc\n' > /etc/apt/sources.list.d/docker.sources
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl daemon-reload
systemctl enable --now containerd docker
docker run --rm hello-world
docker compose version
docker buildx version
docker info --format 'DockerRootDir={{.DockerRootDir}} LoggingDriver={{.LoggingDriver}}'
findmnt --verify --verbose
for path in /srv/labsphere /var/lib/docker /var/lib/containerd; do
    findmnt --target "$path"
done
printf '\nBootstrap completed. fstab backup: %s\n' "$fstab_backup"
if [[ -f /var/run/reboot-required ]]; then
    printf 'Ubuntu requires a reboot. No reboot was performed by this script.\n'
fi
