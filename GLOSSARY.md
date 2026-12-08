# Meter Billing

Water-meter billing for prepaid and postpaid members. NFC cards identify members at staffed payment counters and employees at attendance readers; the backend is the authority for identity, billing, balances, and attendance. NFC never moves money or credits a physical meter.

## Language

### Billing

**Meter**:
A physical water meter at a member's site whose consumption is billed.
_Avoid_: device, unit

**Reading**:
A captured consumption value for a meter at a point in time; the basis of a charge.
_Avoid_: measurement, entry

**Bill**:
The amount a member owes for a postpaid meter's consumption over a period.
_Avoid_: invoice, charge

**Payment**:
A record of money received against a bill or a prepaid recharge, effective only once confirmed under its payment method's rules. It is not the money movement itself.
_Avoid_: transaction, settlement

**Payment Account**:
One of the office's receiving channels (e.g. KPAY, Wave, CBPAY) that members transfer money into. It holds no balance and belongs to the office, not to a member.
_Avoid_: wallet, member account, balance

**Member**:
The customer who occupies a metered site and owes its bills or holds its prepaid account.
_Avoid_: customer, tenant, user

**Owner**:
The operator who manages meters, readings, cards, devices, and payment approval.
_Avoid_: admin, landlord

### Prepaid

**Prepaid Meter**:
A meter whose usage is charged against a backend-held account balance rather than by issuing bills.
_Avoid_: top-up meter

**Postpaid Meter**:
A meter whose usage produces bills the member settles after consumption.
_Avoid_: credit meter

**Meter Account**:
The virtual prepaid balance a prepaid meter draws down. It exists only in the backend and is never written to the physical meter.
_Avoid_: wallet, meter credit, stored value

**Account Ledger**:
The immutable history of credits, debits, and adjustments against a meter account; the auditable source of the balance.
_Avoid_: transaction log, history table

### NFC

**NFC Card**:
A contactless credential carried by a member or employee that identifies its holder to a reader device. Identification only — it does not pay, settle, or measure.
_Avoid_: meter tag, payment card, key card

**Reader Device**:
A registered NFC reader at a payment counter or attendance location, authenticated with its own device credential, never a user session.
_Avoid_: scanner, terminal, bridge

**Tap**:
The act of presenting an NFC card to a reader device; an identification event whose meaning depends on the device type.
_Avoid_: scan, swipe

**Cashier**:
An operator who identifies members by card and confirms counter payments.
_Avoid_: teller, counter staff

**Employee**:
A staff member whose presence is recorded by tapping their card at an attendance reader.
_Avoid_: reader (ambiguous with device), worker

**Attendance Session**:
A record of an employee's check-in and optional check-out at an attendance reader.
_Avoid_: site visit, attendance log, shift

**Card Wallet**:
The stored-value balance attached to one NFC card; the only balance a tap-to-pay event may debit.
_Avoid_: member wallet, card account, purse

**Card Wallet Ledger**:
The append-only record of every card-wallet credit and debit, with the balance after each entry. It is the auditable source of the wallet balance.
_Avoid_: transaction log, wallet history

**Tap Payment**:
A card-wallet payment created by one signed reader tap for a course enrollment or a meter bill/recharge. A repeated request nonce is the same payment, never a second charge.
_Avoid_: NFC payment, card transaction