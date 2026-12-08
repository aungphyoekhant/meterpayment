# Prepaid usage debits are always recorded; balances may go negative

Prepaid meters draw down a backend-held balance when usage readings are charged, and a reading can exceed the remaining balance. We decided the usage debit is always recorded and the balance may go negative as debt, with an owner notification; no automatic valve shutoff exists. "Prepaid" normally implies a credit-limited balance, but water consumption is a physical fact — rejecting the debit would leave real usage unbilled and the ledger diverging from reality.

**Considered Options**: rejecting debits on insufficient funds and hard credit limits were both rejected because they make the ledger lie about consumed water. A negative balance is surfaced as debt for manual follow-up, never as a meter control action.