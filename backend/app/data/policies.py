"""Policy documents for the three fictional retail credit card programs (18 chunks total)."""

from app.models import PolicyChunk

POLICY_CHUNKS: list[PolicyChunk] = [
    # =========================================================================
    # 1. NORTHWIND HOME CARD (furniture retailer)
    # =========================================================================
    PolicyChunk(
        chunk_id="nw_payments",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="payments_due_dates",
        section_title="Payments and Due Dates",
        content=(
            "Northwind Home Card statements close on the 1st of each month, and the payment "
            "due date is the 26th of each month. Payments submitted online or by phone before "
            "5:00 PM ET on the due date are credited the same day. Payments posted after the "
            "due date are considered late."
        ),
    ),
    PolicyChunk(
        chunk_id="nw_late_fees",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="late_fees",
        section_title="Late Fees",
        content=(
            "For the Northwind Home Card, if at least the minimum payment due is not received "
            "by 5:00 PM ET on the payment due date, a late payment fee of $39 is charged to "
            "the account. The late fee appears on the following billing statement."
        ),
    ),
    PolicyChunk(
        chunk_id="nw_grace_period",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="grace_period",
        section_title="Grace Period",
        content=(
            "The Northwind Home Card provides a 25-day grace period on new purchases from the "
            "statement closing date to the payment due date. To avoid interest charges on new "
            "purchases, the full statement balance must be paid by the due date."
        ),
    ),
    PolicyChunk(
        chunk_id="nw_minimum_payment",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="minimum_payment",
        section_title="Minimum Payment",
        content=(
            "The minimum payment due on the Northwind Home Card is the greater of $35 or 2% "
            "of the new statement balance, plus any past-due amount and any billed late fees."
        ),
    ),
    PolicyChunk(
        chunk_id="nw_disputes",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="disputes",
        section_title="Disputes",
        content=(
            "Northwind Home Cardholders may dispute unauthorized or billing-error transactions "
            "within 60 days of the statement date on which the charge first appeared. Once a "
            "dispute is opened, the investigation is completed within 30 calendar days, and "
            "provisional credit may be issued within 10 business days while under review."
        ),
    ),
    PolicyChunk(
        chunk_id="nw_fee_waiver",
        program_id="northwind_home",
        program_name="Northwind Home Card",
        section_id="fee_waiver_policy",
        section_title="Fee Waiver Policy",
        content=(
            "Customer service agents are not authorized to waive, refund, or credit late fees "
            "or other account fees on the Northwind Home Card. All fee waiver or fee reversal "
            "requests require supervisor approval and must be escalated with account context."
        ),
    ),

    # =========================================================================
    # 2. LUMEN BEAUTY CARD (beauty retailer)
    # =========================================================================
    PolicyChunk(
        chunk_id="lb_payments",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="payments_due_dates",
        section_title="Payments and Due Dates",
        content=(
            "Lumen Beauty Card statements close on the 5th of each month, and the payment "
            "due date is the 26th of each month. Payments received by 8:00 PM ET on the due "
            "date post on the same business day. Any payment posted after the due date is "
            "recorded as a late payment."
        ),
    ),
    PolicyChunk(
        chunk_id="lb_late_fees",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="late_fees",
        section_title="Late Fees",
        content=(
            "For the Lumen Beauty Card, a late fee of $35 is assessed if the minimum payment "
            "due is not received by 8:00 PM ET on the payment due date. This $35 late fee is "
            "billed directly to the cardholder's account."
        ),
    ),
    PolicyChunk(
        chunk_id="lb_grace_period",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="grace_period",
        section_title="Grace Period",
        content=(
            "The Lumen Beauty Card includes a 21-day grace period from the statement closing "
            "date to the due date. Interest is not charged on new purchases if the entire "
            "statement balance is paid on or before the due date."
        ),
    ),
    PolicyChunk(
        chunk_id="lb_minimum_payment",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="minimum_payment",
        section_title="Minimum Payment",
        content=(
            "The minimum payment due on the Lumen Beauty Card is the greater of $25 or 3% "
            "of the statement balance, plus any past-due balance and applicable fees."
        ),
    ),
    PolicyChunk(
        chunk_id="lb_disputes",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="disputes",
        section_title="Disputes",
        content=(
            "Lumen Beauty Cardholders must report billing disputes within 60 days of the "
            "statement date showing the transaction. Dispute investigations are resolved within "
            "45 calendar days from the date the dispute is opened."
        ),
    ),
    PolicyChunk(
        chunk_id="lb_fee_waiver",
        program_id="lumen_beauty",
        program_name="Lumen Beauty Card",
        section_id="fee_waiver_policy",
        section_title="Fee Waiver Policy",
        content=(
            "Lumen Beauty Card fee waivers, credits, or fee refunds cannot be approved by "
            "frontline agents. Every fee waiver request requires supervisor approval before "
            "any adjustment can be promised or applied."
        ),
    ),

    # =========================================================================
    # 3. TRAILHEAD OUTDOOR CARD (outdoor gear retailer)
    # =========================================================================
    PolicyChunk(
        chunk_id="to_payments",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="payments_due_dates",
        section_title="Payments and Due Dates",
        content=(
            "Trailhead Outdoor Card statements close on the 10th of each month, and the "
            "payment due date is the 8th of the following month. Payments submitted before "
            "6:00 PM ET on the due date are credited that day. Payments posted after the due "
            "date are treated as late."
        ),
    ),
    PolicyChunk(
        chunk_id="to_late_fees",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="late_fees",
        section_title="Late Fees",
        content=(
            "For the Trailhead Outdoor Card, if the minimum payment due is not received by "
            "6:00 PM ET on the due date, a late fee of $29 is charged to the account."
        ),
    ),
    PolicyChunk(
        chunk_id="to_grace_period",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="grace_period",
        section_title="Grace Period",
        content=(
            "The Trailhead Outdoor Card offers a 28-day grace period on new purchases between "
            "the statement closing date and the payment due date when the previous statement "
            "balance was paid in full."
        ),
    ),
    PolicyChunk(
        chunk_id="to_minimum_payment",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="minimum_payment",
        section_title="Minimum Payment",
        content=(
            "The minimum payment due on the Trailhead Outdoor Card is the greater of $30 or "
            "2.5% of the statement balance, plus any past-due amount and fees."
        ),
    ),
    PolicyChunk(
        chunk_id="to_disputes",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="disputes",
        section_title="Disputes",
        content=(
            "Trailhead Outdoor Cardholders have 90 days from the statement date to file a "
            "transaction dispute. Once submitted, disputes are investigated and resolved "
            "within 20 business days."
        ),
    ),
    PolicyChunk(
        chunk_id="to_fee_waiver",
        program_id="trailhead_outdoor",
        program_name="Trailhead Outdoor Card",
        section_id="fee_waiver_policy",
        section_title="Fee Waiver Policy",
        content=(
            "Frontline agents on the Trailhead Outdoor Card program may not grant or promise "
            "fee waivers, credits, or refunds. All fee waiver requests require supervisor "
            "approval."
        ),
    ),
]
