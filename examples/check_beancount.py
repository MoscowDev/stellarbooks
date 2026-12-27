"""Check both exports with the independent Beancount parser and balance engine."""
from decimal import Decimal
from subprocess import check_output

from beancount import loader
from beancount.core import data
from beancount.ops.summarize import balance_by_account

for args, expected in [
    ([], {"USDC": "3.5768014", "XLM": "-5.0000100"}),
    (["--merchant"], {"USDC": "75", "XLM": "99.9999900"}),
]:
    text = check_output(["node", "examples/beancount.mjs", *args], text=True)
    entries, errors, _ = loader.load_string(text)
    if errors:
        raise ValueError(errors)
    balances, _ = balance_by_account(entries)
    wallets = [v for name, v in balances.items() if name.startswith("Assets:")]
    if len(wallets) != 1:
        raise ValueError(balances)
    actual = {p.units.currency: p.units.number for p in wallets[0]}
    if actual != {k: Decimal(v) for k, v in expected.items()}:
        raise ValueError(actual)
    print("Merchant" if args else "Captured exchange", len(list(data.filter_txns(entries))), actual)
