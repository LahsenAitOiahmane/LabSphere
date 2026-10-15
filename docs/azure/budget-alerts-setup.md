# LabSphere development budget alerts

Date: 2026-10-15. User-approved configuration; NOT created/verified yet.
Missing prerequisite: an authenticated Azure management session available to the
operator. Do not grant the VM billing-management permissions to solve this.

## Approved settings

| Setting | Value |
|---|---|
| Subscription | Azure subscription 1 |
| Subscription ID | afd8c258-80b0-4143-b64a-0ce54be69c67 |
| Scope | rg-labsphere-dev resource group |
| Budget name | budget-labsphere-dev-monthly |
| Reset period | Monthly (calendar month) |
| Amount | USD 50, subject to confirming the scope's displayed currency is USD |
| Start | First day of current month; 2026-10-01 if created in October 2026 |
| Expiration | 2027-10-01; review/renew before expiration |
| Alert type | Actual cost, not Forecasted |
| Thresholds | 50%, 80%, 100% = USD 25, 40, 50 |
| Email | Previously supplied owner Outlook address; enter in Portal, not source |
| Action group / automated action | None; email only |
| Extra tag/service filters | None; all resource-group costs |

The amount is a warning target, not a purchase, prepaid balance or extra charge.
It does not suspend resources or cap invoices. RG scope excludes anything billed
outside that resource group. Subscription-wide monitoring would be a separate
scope decision. Verify currency: do not silently substitute 50 EUR/MAD for USD 50
or assume the budget API accepts an arbitrary currency override.

## Portal steps

1. Open https://portal.azure.com/ and sign in to the existing subscription.
2. Resource groups > rg-labsphere-dev > Cost Management > Budgets > Add.
   Alternatively open Cost Management > Budgets and Change scope to this RG.
3. Confirm subscription/RG and displayed currency USD. Enter the approved name,
   Monthly, amount 50, start 2026-10-01 and expiration 2027-10-01.
4. Next > alerts: add three enabled Actual alerts, thresholds 50, 80 and 100
   percent. Enter the owner's previously supplied Outlook address as recipient.
   No action group or shutdown automation is needed.
5. Review and Create. This step must actually succeed; a prepared template is not
   an active budget. If subscription support/permissions/currency prevents this,
   record the message and resolve through an authorized human, not the VM role.
6. Reopen the saved budget: verify scope, monthly amount/currency, start/end,
   enabled actual thresholds and recipient. Record a redacted screenshot or safe
   summary in the task journal. Portal success is configuration evidence, not
   evidence that a threshold email was delivered.

An existing budget with this name must be reviewed before editing to avoid
overwriting someone else's settings. Editing/removing this specific email budget
does not delete project resources. No budget was created by preparing this guide.

## How to interpret alerts and costs

Azure evaluates accumulated reported costs, not an instantaneous VM meter.
Cost data and budget evaluation have delays, so alerts cannot prevent overspend.
Credits/free-trial balance and invoice taxes/adjustments need separate review;
do not treat the budget graph as an authoritative remaining-credit counter.

The VM's user-supplied quote is USD 0.192/hour, not independently repriced today.
At that quoted rate, USD 50 covers about 260 compute hours before disks, public IP,
Blob and other charges; 730 hours would be USD 140.16 compute alone. Auto-shutdown
helps only while the VM is deallocated; attached disks/storage and applicable IP
charges continue. The budget does not change that auto-shutdown configuration.

Email-based budget alerts do not require adding VM monitoring agents, Log
Analytics, an action group or a paid SMS channel in this procedure. No new paid
service is provisioned by this guide. Current actual spend was not queried.

## Validation status

- USD 50 and Actual 50/80/100% thresholds: approved by user.
- Authenticated creation: pending.
- Saved budget and recipient verified: pending.
- Actual alert delivery: not tested.

See [task journal](../journal/2026-10-15-postgres-backups-and-budget-alerts.md).

Sources: [Microsoft budget tutorial](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets),
[Budget API](https://learn.microsoft.com/en-us/rest/api/consumption/budgets/create-or-update?view=rest-consumption-2024-08-01).
