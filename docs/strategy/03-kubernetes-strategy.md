# Kubernetes strategy

## Adoption gate

Kubernetes is a target, not a sprint-zero dependency. Start with Compose and adopt K8s when at least two hold: near-zero-downtime updates are required; independent scaling/isolation is required; Compose repeatedly misses RTO; a three-worker production cluster is funded; two members can diagnose scheduling, networking, storage and certificates.

Single-node k3s is for learning/staging and is not highly available. Preferred managed candidate after the cloud ADR is OCI OKE Basic or the selected-provider equivalent.

## Desired state

Terraform provisions cloud/network/cluster. One Helm chart under `deploy/helm/labsphere` plus environment values declares workloads. Argo CD is optional after the pilot; before that GitHub Actions deploys through OIDC.

- Separate prod/non-prod clusters when affordable; otherwise strict namespaces, quotas and identities: `labsphere-staging`, `labsphere-prod`, `observability`, `security`, `ingress`.
- Default-deny NetworkPolicies; permit DNS and exact application flows.
- Pod Security Admission `restricted`; exceptions require an expiring ADR.
- Gateway API/ingress and cert-manager; domain services never expose public LoadBalancers.

Each stateless service has Deployment, ClusterIP Service, least-privilege ServiceAccount, startup/readiness/liveness probes, resources, topology spread, anti-affinity, PodDisruptionBudget and restricted security context. Production targets two replicas where capacity permits and `maxUnavailable: 0`. CronJobs use `concurrencyPolicy: Forbid`; migrations use a backward-compatible pre-deploy Job. HPA/KEDA follows measurements.

## Data, policy and release

Prefer managed PostgreSQL and object storage outside the cluster. In-cluster state requires a supported operator, encrypted storage, anti-affinity, tested snapshots and disruption runbooks. A PersistentVolume is not a backup. Keep search on dedicated nodes/service.

Admission permits approved signed digests. Kyverno/Gatekeeper rejects privilege, latest tags, host paths, missing limits, unapproved registries and stray public services. Checkov/kube-linter scan manifests; Trivy Operator scans live workloads. Production writes occur through automation.

Release: publish signed image/chart; deploy exact digest to staging; migrate and run smoke, integration, E2E and ZAP; tag from `main`; approve protected production; verify rollout and synthetic journey. Application rollback is automatic for health failure. Database changes use expand/migrate/contract and forward-fix by default.

## Reliability exit test

SLOs: 99% API availability, p95 below 500 ms at 50 concurrent users, scheduled notifications within 15 minutes. Alert on scheduling, crash loops, probes, certificates, disk, queue lag and restarts. Demonstrate pod loss, worker drain, failed rollout, expired secret, duplicate event, DLQ replay and clean-cluster restore within RTO 4h/RPO 24h.

