"""Load the production route helper without emulating GenVM storage."""

import importlib.util
import sys
import types
from pathlib import Path


def load_contract_module():
    decorators = types.SimpleNamespace(write=lambda fn: fn, view=lambda fn: fn)
    fake_gl = types.SimpleNamespace(
        Contract=type("Contract", (), {}),
        public=decorators,
        vm=types.SimpleNamespace(UserError=RuntimeError),
        message=types.SimpleNamespace(sender_address="0x" + "1" * 40),
    )
    fake_genlayer = types.ModuleType("genlayer")
    fake_genlayer.gl = fake_gl
    fake_genlayer.u256 = int
    fake_genlayer.Address = str
    fake_genlayer.TreeMap = dict
    fake_genlayer.DynArray = list

    module_path = Path(__file__).parents[2] / "contracts" / "stepfree.py"
    spec = importlib.util.spec_from_file_location("stepfree_contract_for_route_tests", module_path)
    module = importlib.util.module_from_spec(spec)
    prior_genlayer = sys.modules.get("genlayer")
    sys.modules["genlayer"] = fake_genlayer
    try:
        spec.loader.exec_module(module)
    finally:
        if prior_genlayer is None:
            del sys.modules["genlayer"]
        else:
            sys.modules["genlayer"] = prior_genlayer
    return module
