"""Use the linter's already cached GenVM bundle when available."""

from pathlib import Path

try:
    import gltest.direct.sdk_loader as sdk_loader

    cached_linter_bundle = Path.home() / ".cache" / "genvm-linter"
    expected_bundle = cached_linter_bundle / "genvm-universal-genlayerlabs-genvm-manager-v0.6.0-rc17.tar.xz"
    if expected_bundle.is_file():
        sdk_loader.CACHE_DIR = cached_linter_bundle
except ImportError:
    pass
