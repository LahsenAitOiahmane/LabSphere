# Azure VM creation and initial SSH access

Date: 2026-10-15 (Africa/Casablanca). Retrospective record based on the user's
Azure portal review, SSH transcript and subsequent live read-only verification.
The user created the Azure resources; the assistant did not provision them.

## Purpose and decisions

Create a shared LabSphere development host for Docker Compose and the future
six Spring Boot services, gateway, frontend and dependencies. The user selected
Azure instead of OCI. Azure subscription credits and the ability to create the
chosen x64 VM were visible in the portal. A final cloud cost comparison or campus
latency comparison was not performed; Azure is a user decision, not a measured
winner over other providers.

A VM supports the initial Compose workflow with fewer platform resources than
an AKS deployment. D4as_v4 gives 4 vCPUs and 16 GiB memory. Managed disks preserve
data beyond a VM lifecycle; a direct public IP and restricted SSH support initial
administration. No Azure Load Balancer is required for this single development
host. GHCR and GitHub Actions remain the planned registry/build system. Azure
Blob Storage, Key Vault and AKS have not been provisioned in this task.

## Portal configuration reported by user

| Setting | Value |
|---|---|
| Subscription | Azure subscription 1; subscription ID and offer type not supplied |
| Resource group | rg-labsphere-dev |
| VM | vm-labsphere-dev-01 |
| Region/zone | East US / availability zone 1 |
| Size | Standard_D4as_v4, 4 vCPU / 16 GiB RAM |
| Image | Ubuntu Server 24.04 LTS, x64, managed OS disk |
| Security | Trusted Launch, Secure Boot and vTPM enabled; integrity monitoring off |
| OS disk | 64 GiB StandardSSD_LRS; delete with VM disabled |
| Data disk | One 128 GiB disk seen live; delete with VM disabled; actual storage tier/name/LUN not independently verified |
| Temporary disk | 32 GiB, mounted at /mnt; not persistent application storage |
| Network | New vnet-eastus-1 / snet-eastus-1; CIDRs not supplied |
| Public IP | 172.208.106.244, resource vm-labsphere-dev-01-ip; SKU/allocation not verified |
| NIC NSG | nsg-labsphere-dev |
| Inbound rules | Portal says public inbound ports None; actual NSG/subnet rules not inspected |
| Desired rules | TCP 22 only from team public IPs /32; 80/443 when publishing web access; default inbound deny otherwise |
| Load balancer/Spot | Both disabled |
| Accelerated networking | Enabled |
| SSH | azureuser, RSA key pair vm-labsphere-dev-01_key; Entra login off |
| Local private key path | C:\Users\sadik\Downloads\vm-labsphere-dev-01_key.pem; key contents never recorded |
| Identity | System-assigned managed identity enabled |
| Shutdown | 23:00 Morocco Standard Time, notification enabled |
| Boot diagnostics | Enabled; OS guest diagnostics and app health monitoring off |
| Backup / Site Recovery | Off; independent backup is still required before business data |
| Patching | Image default; periodic assessment/hotpatch off |
| Advanced | SCSI controller; no extensions, VM apps, cloud-init or capacity reservation |
| Deletion | NIC/public IP deletion with VM enabled; both disks retained |
| Tags | env=dev, owner=team, project=LabSphere; user selected propagation across resource types |

Tag targets listed in a wizard do not prove that those resource types were created.
No SQL VM, recovery vault or storage account existence is inferred from tag rows.

## Price assumptions

Portal quote: USD 0.1920 per allocated VM hour in East US. Compute-only estimates:

- 730 hours/month: USD 140.16.
- 8 hours/day for 30 days (240 hours): USD 46.08.

Disks, public IP, traffic, backups, monitoring and taxes are excluded. Credits can
offset eligible charges but do not make this VM always free. Actual spend and
credit balance were not queried. Deallocate when unused to stop compute billing;
retained disks and some network resources can continue to incur charges.

## Commands and validation

User connected from PowerShell:

```powershell
ssh -i "$env:USERPROFILE\Downloads\vm-labsphere-dev-01_key.pem" azureuser@172.208.106.244
```

Initial failure: OpenSSH rejected the private key because inherited Windows ACLs
granted CodexSandboxUsers read access. The assistant inspected file metadata/ACLs
only, then replaced that file's ACL with a protected owner-only FullControl rule
for DESKTOP-RUMPC8D\sadik using Get-Acl, FileSecurity and Set-Acl. No VM key reset
or SSH daemon change was needed. Batch-mode SSH with StrictHostKeyChecking=yes
and remote `id -un` subsequently returned `azureuser`.

Later connection attempts were temporarily refused before authentication. No
cloud settings were changed, and a subsequent read-only connection succeeded.
The cause of the transient refusal is unknown.

## Rollback and cleanup

No resource was deleted. Removing this dedicated resource group later will also
remove disks/resources in it, even when per-VM disk retention is configured.
Back up and verify data before any deletion. If deleting only the VM, inspect
retained OS/data disks and their costs. Remove obsolete NSG rules and public IPs
only after confirming that they are no longer needed.

## Next steps

Initialize persistent data storage, install Docker/Compose, enforce mount-before-
container startup, configure backup/budget alerts, and deploy dependencies through
version-controlled configuration. Kubernetes and a production environment are
separate future decisions. See the separate bootstrap journal for current state.

## Sources

- [D-series specifications](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/dasv4-series)
- [Azure disk mounting](https://learn.microsoft.com/en-us/azure/virtual-machines/linux/attach-disk-portal)
- [VM billing states](https://learn.microsoft.com/en-us/azure/virtual-machines/states-billing)
- [Windows OpenSSH file permissions](https://github.com/PowerShell/Win32-OpenSSH/wiki/Security-protection-of-various-files-in-win32-openssh)
