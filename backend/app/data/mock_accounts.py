"""Mock System of Record data for 7 fictional cardholders across 3 card programs."""

from typing import Any

RAW_ACCOUNTS: dict[str, dict[str, Any]] = {
    "ch_001": {
        "cardholder_id": "ch_001",
        "name": "Maya Lin",
        "card_number": "4532881944021042",
        "program_id": "northwind_home",
        "program_name": "Northwind Home Card",
        "account_status": "Open",
        "credit_limit": 5000.00,
        "current_balance": 1284.50,
        "autopay_enabled": False,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-01",
                "due_date": "2026-12-26",
                "statement_balance": 1284.50,
                "minimum_payment_due": 35.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-01",
                "due_date": "2026-11-26",
                "statement_balance": 1245.50,
                "minimum_payment_due": 35.00,
                "status": "Paid Late",
            },
            {
                "statement_id": "STMT-2026-10",
                "statement_date": "2026-10-01",
                "due_date": "2026-10-26",
                "statement_balance": 620.00,
                "minimum_payment_due": 35.00,
                "status": "Paid On Time",
            },
        ],
        "transactions": [
            {
                "transaction_id": "TXN-9011",
                "date": "2026-11-18",
                "merchant": "Northwind Home Furnishings",
                "category": "Home & Furniture",
                "amount": 645.50,
                "status": "Posted",
            },
            {
                "transaction_id": "TXN-9004",
                "date": "2026-10-22",
                "merchant": "Northwind Lighting Studio",
                "category": "Home Decor",
                "amount": 280.00,
                "status": "Posted",
            },
        ],
        "payments": [
            {
                "payment_id": "PMT-3102",
                "payment_date": "2026-11-29",
                "due_date": "2026-11-26",
                "amount": 150.00,
                "method": "ACH Bank Transfer",
                "on_time": False,
            },
            {
                "payment_id": "PMT-2980",
                "payment_date": "2026-10-24",
                "due_date": "2026-10-26",
                "amount": 200.00,
                "method": "ACH Bank Transfer",
                "on_time": True,
            },
        ],
        "fees": [
            {
                "fee_id": "FEE-7712",
                "date": "2026-11-27",
                "fee_type": "Late Payment Fee",
                "amount": 39.00,
                "reason": "Minimum payment of $35.00 was not received by the 2026-11-26 due date (payment posted 2026-11-29).",
                "related_statement_id": "STMT-2026-11",
            }
        ],
        "disputes": [],
    },
    "ch_002": {
        "cardholder_id": "ch_002",
        "name": "Marcus Vance",
        "card_number": "4532881944028831",
        "program_id": "northwind_home",
        "program_name": "Northwind Home Card",
        "account_status": "Open",
        "credit_limit": 7500.00,
        "current_balance": 2140.00,
        "autopay_enabled": True,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-01",
                "due_date": "2026-12-26",
                "statement_balance": 1640.00,
                "minimum_payment_due": 35.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-01",
                "due_date": "2026-11-26",
                "statement_balance": 2140.00,
                "minimum_payment_due": 42.80,
                "status": "Paid On Time",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-9120",
                "date": "2026-11-12",
                "merchant": "Northwind Home Rugs",
                "category": "Home & Furniture",
                "amount": 490.00,
                "status": "Disputed",
            },
            {
                "transaction_id": "TXN-9088",
                "date": "2026-11-05",
                "merchant": "Northwind Home Furnishings",
                "category": "Home & Furniture",
                "amount": 1650.00,
                "status": "Posted",
            },
        ],
        "payments": [
            {
                "payment_id": "PMT-3115",
                "payment_date": "2026-11-25",
                "due_date": "2026-11-26",
                "amount": 500.00,
                "method": "AutoPay",
                "on_time": True,
            }
        ],
        "fees": [],
        "disputes": [
            {
                "dispute_id": "DSP-3904",
                "opened_date": "2026-11-20",
                "transaction_id": "TXN-9120",
                "merchant": "Northwind Home Rugs",
                "amount": 490.00,
                "reason": "Merchandise not received",
                "status": "Under Investigation",
                "expected_resolution_date": "2026-12-20",
            }
        ],
    },
    "ch_003": {
        "cardholder_id": "ch_003",
        "name": "Jordan Patel",
        "card_number": "4916772033194418",
        "program_id": "lumen_beauty",
        "program_name": "Lumen Beauty Card",
        "account_status": "Open",
        "credit_limit": 2500.00,
        "current_balance": 485.00,
        "autopay_enabled": False,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-05",
                "due_date": "2026-12-26",
                "statement_balance": 485.00,
                "minimum_payment_due": 25.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-05",
                "due_date": "2026-11-26",
                "statement_balance": 450.00,
                "minimum_payment_due": 25.00,
                "status": "Paid Late",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-8210",
                "date": "2026-11-10",
                "merchant": "Lumen Beauty Flagship",
                "category": "Beauty & Skincare",
                "amount": 215.00,
                "status": "Posted",
            }
        ],
        "payments": [
            {
                "payment_id": "PMT-4019",
                "payment_date": "2026-11-30",
                "due_date": "2026-11-26",
                "amount": 60.00,
                "method": "Debit Card Payment",
                "on_time": False,
            }
        ],
        "fees": [
            {
                "fee_id": "FEE-8840",
                "date": "2026-11-27",
                "fee_type": "Late Payment Fee",
                "amount": 35.00,
                "reason": "Minimum payment of $25.00 was not received by the 2026-11-26 due date (payment posted 2026-11-30).",
                "related_statement_id": "STMT-2026-11",
            }
        ],
        "disputes": [],
    },
    "ch_004": {
        "cardholder_id": "ch_004",
        "name": "Sophia Chen",
        "card_number": "4916772033197729",
        "program_id": "lumen_beauty",
        "program_name": "Lumen Beauty Card",
        "account_status": "Open",
        "credit_limit": 3000.00,
        "current_balance": 320.00,
        "autopay_enabled": True,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-05",
                "due_date": "2026-12-26",
                "statement_balance": 145.00,
                "minimum_payment_due": 25.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-05",
                "due_date": "2026-11-26",
                "statement_balance": 320.00,
                "minimum_payment_due": 25.00,
                "status": "Paid On Time",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-8305",
                "date": "2026-11-14",
                "merchant": "Lumen Beauty Online",
                "category": "Beauty & Skincare",
                "amount": 145.00,
                "status": "Posted",
            }
        ],
        "payments": [
            {
                "payment_id": "PMT-4055",
                "payment_date": "2026-11-24",
                "due_date": "2026-11-26",
                "amount": 320.00,
                "method": "AutoPay",
                "on_time": True,
            }
        ],
        "fees": [],
        "disputes": [],
    },
    "ch_005": {
        "cardholder_id": "ch_005",
        "name": "Elena Brooks",
        "card_number": "4716904412005590",
        "program_id": "trailhead_outdoor",
        "program_name": "Trailhead Outdoor Card",
        "account_status": "Open",
        "credit_limit": 4500.00,
        "current_balance": 890.50,
        "autopay_enabled": True,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-10",
                "due_date": "2027-01-08",
                "statement_balance": 640.50,
                "minimum_payment_due": 30.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-10",
                "due_date": "2026-12-08",
                "statement_balance": 890.50,
                "minimum_payment_due": 30.00,
                "status": "Paid On Time",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-7412",
                "date": "2026-11-19",
                "merchant": "Trailhead Alpine Gear",
                "category": "Outdoor Equipment",
                "amount": 184.50,
                "status": "Disputed",
            },
            {
                "transaction_id": "TXN-7390",
                "date": "2026-11-08",
                "merchant": "Trailhead Basecamp Store",
                "category": "Outdoor Apparel",
                "amount": 310.00,
                "status": "Posted",
            },
        ],
        "payments": [
            {
                "payment_id": "PMT-5011",
                "payment_date": "2026-12-05",
                "due_date": "2026-12-08",
                "amount": 250.00,
                "method": "AutoPay",
                "on_time": True,
            }
        ],
        "fees": [],
        "disputes": [
            {
                "dispute_id": "DSP-4021",
                "opened_date": "2026-11-25",
                "transaction_id": "TXN-7412",
                "merchant": "Trailhead Alpine Gear",
                "amount": 184.50,
                "reason": "Duplicate charge on statement",
                "status": "Open - Under Review",
                "expected_resolution_date": "2026-12-23",
            }
        ],
    },
    "ch_006": {
        "cardholder_id": "ch_006",
        "name": "Liam O'Connor",
        "card_number": "4716904412006123",
        "program_id": "trailhead_outdoor",
        "program_name": "Trailhead Outdoor Card",
        "account_status": "Open",
        "credit_limit": 6000.00,
        "current_balance": 1529.00,
        "autopay_enabled": False,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-10",
                "due_date": "2027-01-08",
                "statement_balance": 1429.00,
                "minimum_payment_due": 35.73,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-10",
                "statement_date": "2026-10-10",
                "due_date": "2026-11-08",
                "statement_balance": 1500.00,
                "minimum_payment_due": 37.50,
                "status": "Paid Late",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-7105",
                "date": "2026-10-18",
                "merchant": "Trailhead Outpost",
                "category": "Camping Gear",
                "amount": 420.00,
                "status": "Posted",
            }
        ],
        "payments": [
            {
                "payment_id": "PMT-4990",
                "payment_date": "2026-11-11",
                "due_date": "2026-11-08",
                "amount": 100.00,
                "method": "ACH Bank Transfer",
                "on_time": False,
            }
        ],
        "fees": [
            {
                "fee_id": "FEE-6620",
                "date": "2026-11-09",
                "fee_type": "Late Payment Fee",
                "amount": 29.00,
                "reason": "Minimum payment of $37.50 was not received by the 2026-11-08 due date (payment posted 2026-11-11).",
                "related_statement_id": "STMT-2026-10",
            }
        ],
        "disputes": [],
    },
    "ch_007": {
        "cardholder_id": "ch_007",
        "name": "Nadia Al-Mansoor",
        "card_number": "4532881944023309",
        "program_id": "northwind_home",
        "program_name": "Northwind Home Card",
        "account_status": "Open",
        "credit_limit": 8000.00,
        "current_balance": 940.00,
        "autopay_enabled": True,
        "statements": [
            {
                "statement_id": "STMT-2026-12",
                "statement_date": "2026-12-01",
                "due_date": "2026-12-26",
                "statement_balance": 500.00,
                "minimum_payment_due": 35.00,
                "status": "Current",
            },
            {
                "statement_id": "STMT-2026-11",
                "statement_date": "2026-11-01",
                "due_date": "2026-11-26",
                "statement_balance": 940.00,
                "minimum_payment_due": 35.00,
                "status": "Paid On Time",
            }
        ],
        "transactions": [
            {
                "transaction_id": "TXN-9201",
                "date": "2026-11-15",
                "merchant": "Northwind Kitchen & Bath",
                "category": "Home Improvement",
                "amount": 940.00,
                "status": "Posted",
            }
        ],
        "payments": [
            {
                "payment_id": "PMT-3180",
                "payment_date": "2026-11-22",
                "due_date": "2026-11-26",
                "amount": 940.00,
                "method": "AutoPay",
                "on_time": True,
            }
        ],
        "fees": [],
        "disputes": [],
    },
}
