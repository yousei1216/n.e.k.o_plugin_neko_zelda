from pathlib import Path


def test_plugin_manifest_exists() -> None:
    root = Path(__file__).resolve().parents[1]
    manifest = root / "plugin.toml"
    assert manifest.is_file()
    text = manifest.read_text(encoding="utf-8")
    assert 'id = "neko_zelda"' in text
    assert 'entry = "plugin.plugins.neko_zelda:ZeldaPlugin"' in text


def test_game_runtime_bundled() -> None:
    root = Path(__file__).resolve().parents[1]
    game = root / "static" / "game"
    assert (root / "static" / "index.html").is_file()
    assert (game / "town" / "title.html").is_file()
    assert (game / "town" / "city_town.html").is_file()
    assert (game / "town" / "cards.html").is_file()
    assert (game / "town" / "techdungeon.html").is_file()
    assert (game / "assets").is_dir()
