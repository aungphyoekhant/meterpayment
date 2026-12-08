# MeterPayment development and production workflow

## Add a feature

1. **Define the business outcome.** Identify who does the work, what they need to accomplish, and how the office will verify the result. Describe who can see or change records and what should happen if an action fails, is repeated, or needs a correction. Use the terms in the [glossary](../GLOSSARY.md).
2. **Create or update a GitHub issue.** Record the outcome, scope, acceptance criteria, and verification steps in the issue. Follow the [issue tracker conventions](agents/issue-tracker.md). For a change that affects money, include a worked example with the expected bill amount, payment status, and reconciliation result.
3. **Implement one issue on an integration branch.** Follow the relevant [architecture context](context/) and [decisions](adr/). A typical feature touches a NestJS module for permissions and business rules, a Prisma schema and migration when persisted data changes, and a React route, feature, and API service for the operator's workflow. Keep existing records usable through the change. Exercise retries and concurrent requests where they can affect bills or payments.
4. **Verify and open a PR.** Link the issue with `Fixes #<number>` and record which acceptance criteria were exercised, the commands and results, and any remaining gaps. Include migration and recovery steps when the change affects stored data. Walk through the feature in staging with realistic sample data and the relevant roles.

Run the applicable repository checks. From the project root:

```bash
npm run generate
npm run build
npm test -- --runInBand
npm run build --prefix client
```

For API flows, run `npm run test:e2e`. The current suite substitutes Prisma, Redis, and object storage, so also exercise persistence and file uploads in staging when relevant. For schema changes, use `npx prisma migrate status` and rehearse `npx prisma migrate deploy` against a representative staging database. Verify the behavior through the normal UI and API entry points, including permissions and recovery from errors. For changes to bill or payment totals, compare the records and export against the expected amounts.

## Run the first postpaid billing cycle

The pilot serves one operating organization at one site with a small group of members. The Owner supplies the actual billing period, flat unit price, due date, office payment account, and verified opening readings before the cycle starts.

Set `POSTPAID_BILL_REVIEW_REQUIRED=true` in the single-site pilot API environment. The **Review bill batch** action under **Bills** includes all active postpaid meters in that deployment and uses calendar months in Asia/Yangon. Verify the active meter list before the pilot. In this mode the API blocks direct postpaid bill creation and skips postpaid meters in the scheduled billing job. Finish entering a meter's readings for the month before issuing its bill. New readings for that month require a billing correction after issuance.

| Step | Who | What they do |
| --- | --- | --- |
| Prepare the cycle | Owner | Verify each pilot meter's opening reading and the member's contact details. Issue a one-time invitation so the member can set up portal access. |
| Review readings and issue bills | Owner | Select the billing period, enter the unit price and due date, and review readings, usage, amounts, and exceptions. Confirm issuance for valid meters. Correct exceptions and issue the remaining bills when ready. Keep automatic postpaid issuance off during the pilot. |
| Pay a bill | Member | View the issued bill, pay the full amount into the designated office payment account, and upload the receipt and transfer reference. |
| Confirm receipt of funds | Owner | Match the transfer reference and amount to the office account statement before confirming the payment. Track unmatched items until resolved. |
| Reconcile and close | Owner | Compare the confirmed payment export with the statement. Record the reason for any bill void or payment confirmation reversal and retain the original record and the actor. Handle any refund through the office payment account. |

## Prepare the pilot release

- **Business sign-off.** The Owner checks one full staging cycle from readings to reconciliation, including a correction. Record the expected and actual amounts and confirm the procedure works for staff and members.
- **Access and retries.** Verify that members can claim only their invited meter access, see only their own issued bills and payments, and cannot issue bills or confirm payments. Retry batch issuance and payment submission to verify that each business action is recorded once.
- **Recovery.** Name the technical operator responsible for deployments, alerts, and recovery. Rehearse migration deployment in staging and restore a backup to a separate environment. Check that bills, payments, and uploaded receipts are usable after restoration. Record the recovery steps and who can execute them.
- **Release.** Once the Owner signs off, the technical operator deploys the reviewed build, checks service and database connectivity, and verifies the main screens and permissions in production. Monitor application errors and billing failures during the pilot. The Owner reviews exceptions and reconciles the first live cycle.

## Implementation order

1. **Review and issue a postpaid bill batch.** Preview a selected period with the office's unit price and due date. Use the latest valid reading in the period and the verified reading immediately before it. Flag missing or invalid readings, require review again if a reviewed reading changes, and enforce one bill per meter and period on issuance.
2. **Set up member access and verify the payment flow.** Add one-time invitations. Exercise member scoping, receipt upload, statement-based confirmation, and duplicate submission handling.
3. **Reconcile and correct payments and bills.** Export confirmed payments with bill, amount, confirmation date, and transfer reference. Give the Owner a way to track exceptions and record bill voids and payment confirmation reversals with their reasons and history.
4. **Rehearse and release the pilot.** Use the production preparation checks above and record the Owner's sign-off before the live cycle.
