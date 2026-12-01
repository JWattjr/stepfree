"""Work around the direct runner's Windows stdin-tempfile cleanup order."""

import os
from pathlib import Path
import sys

import pytest


@pytest.fixture(autouse=True)
def _windows_stdin_cleanup(direct_vm):
    if sys.platform != "win32":
        yield
        return

    from gltest.direct import loader

    original_inject = loader._inject_message_to_fd0
    original_load = loader._load_module
    original_unlink = os.unlink
    deferred_paths = []

    def unlink_after_stdin_is_restored(path, *args, **kwargs):
        try:
            return original_unlink(path, *args, **kwargs)
        except PermissionError:
            deferred_paths.append(Path(path))

    def safe_inject(vm):
        os.unlink = unlink_after_stdin_is_restored
        try:
            original_inject(vm)
        finally:
            os.unlink = original_unlink

    def load_with_reset_registration(contract_path):
        from genlayer.gl import genvm_contracts

        genvm_contracts.__known_contract__ = None
        return original_load(contract_path)

    loader._inject_message_to_fd0 = safe_inject
    loader._load_module = load_with_reset_registration
    try:
        yield
    finally:
        loader._inject_message_to_fd0 = original_inject
        loader._load_module = original_load
        stdin_fd = getattr(direct_vm, "_original_stdin_fd", None)
        if stdin_fd is not None:
            os.dup2(stdin_fd, 0)
            os.close(stdin_fd)
            direct_vm._original_stdin_fd = None
        for path in deferred_paths:
            path.unlink(missing_ok=True)
