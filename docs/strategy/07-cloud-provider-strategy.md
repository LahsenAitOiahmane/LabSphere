# Cloud-provider decision strategy

Information and offers were verified on 14 October 2026. Free offers can change; re-check official pricing and regional capacity before the ADR.

## Workload requirements

The decision must support ARM64 and AMD64 containers, Terraform, private networking, TLS, object backup, OIDC from GitHub, Kubernetes or VM/Compose, monitoring export, Casablanca-appropriate latency, data-location approval by UCA, RPO 24h/RTO 4h and a hard monthly budget alert.

## Current free/trial landscape

| Provider | Verified offer | Kubernetes implication | Main concern |
|---|---|---|---|
| OCI | Always Free includes limited compute/storage; current OCI docs show 1,500 A1 OCPU-hours and 9,000 GB-hours (equivalent to 2 OCPU/12 GB for an Always Free tenancy); Basic OKE control plane is free | worker compute/storage still consumes allowance; good ARM fit | regional capacity and changed allowance versus older 4 OCPU/24 GB documents |
| Google Cloud | $300 credit for 90 days plus selected Free Tier products | GKE gives $74.40 monthly cluster-management credit for one eligible zonal/Autopilot cluster; workers cost extra | ongoing worker/database cost after trial |
| Azure | $200 for 30 days, selected services free 12 months and always-free quotas | strong AKS ecosystem; compute and managed data generally exceed a zero-cost student baseline | short credit window and post-trial cost |
| AWS | new customers get $100 plus up to $100 earned credits; Free plan ends at six months or credit exhaustion | EKS/worker costs make it a trial candidate, not the default free production target | more cost complexity and selected-service limits |

Official references:

- OCI Free Tier: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm
- OCI Always Free resources: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- OCI OKE pricing: https://www.oracle.com/cloud/cloud-native/kubernetes-engine/pricing/
- Google Cloud Free Program: https://docs.cloud.google.com/free/docs/free-cloud-features
- GKE pricing: https://cloud.google.com/kubernetes-engine/pricing
- Azure free account: https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account
- AWS Free Tier: https://aws.amazon.com/free/free-tier-faqs/

## Weighted scorecard

Score each 1–5 using proof, not marketing.

| Criterion | Weight | Required evidence |
|---|---:|---|
| Cost after credits and predictability | 25 | calculator export for staging and production; egress/backup included |
| Free/trial fit for 16 weeks | 15 | account eligibility, quotas, expiry and capacity test |
| Reliability and recoverability | 15 | region/AZ design, snapshots, restore and support limits |
| Security/compliance/data location | 15 | encryption, IAM/OIDC, audit, region and UCA approval |
| Operational simplicity for four people | 10 | deploy, patch, rotate, debug and restore effort |
| Kubernetes/VM portability | 10 | Terraform/Helm proof and exit test |
| Performance/latency to Marrakech | 5 | measured p50/p95 from campus/VPN |
| Skills/ecosystem | 5 | team proficiency and documentation |

Mandatory fail conditions: UCA rejects public cloud/data region; required services unavailable; no budget guardrail; restore cannot meet RTO/RPO; ARM-only dependency fails; or account capacity is unreliable for the demonstration.

## Proof of concept

For OCI, GCP and one of Azure/AWS:

1. Create isolated account/project, MFA, least privilege, budget at 50/75/90/100%.
2. Terraform network, one compute node, object bucket, workload identity and logs.
3. Deploy gateway, one Java service, PostgreSQL, RabbitMQ and representative telemetry.
4. Build/pull both architectures; measure deployment, idle/loaded resources and campus latency.
5. Back up, delete and restore. Measure time and document missing controls.
6. Run cost estimate for Compose VM, managed K8s and production-like data/ELK.
7. Destroy trial resources and verify no billable orphan.

## Recommendation

Choose OCI for the first shared Compose staging environment if current home-region A1 capacity is actually obtainable. Size the design to the current official 2 OCPU/12 GB Always Free documentation, not the older 4 OCPU/24 GB assumption. Put observability in a constrained separate profile or external service; full ELK may not fit reliably.

Do not choose production K8s solely because OKE Basic control plane is free: workers, volumes, load balancing, NAT/egress and operations still matter. Keep Terraform, Helm, S3-compatible objects, PostgreSQL and OpenTelemetry portable. Select production provider only after the scorecard and UCA data-hosting decision. Maintain a local/demo recovery path and a quarterly portability drill.

