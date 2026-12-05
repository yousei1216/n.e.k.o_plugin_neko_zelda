"""林悠怡传说（N.E.K.O 插件 · v0.0.1 试玩版）

自带完整箱庭 RPG 游戏的纯静态 HTML/JS 插件：
游戏本体打包在 ``static/game/`` 下，由插件面板 ``/plugin/neko_zelda/ui/`` 直接伺服。
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

try:
    from plugin.sdk.plugin import (
        NekoPluginBase,
        Ok,
        neko_plugin,
        plugin_entry,
        tr,
    )
except ModuleNotFoundError:
    def neko_plugin(cls):  # type: ignore[misc]
        return cls

    def _pass_deco(**_kwargs):  # type: ignore[misc]
        def deco(fn):
            return fn
        return deco

    plugin_entry = _pass_deco

    def tr(key, default=None, **_kwargs):  # type: ignore[misc]
        return default

    class Ok:  # type: ignore[no-redef]
        def __init__(self, value=None):
            self.value = value

    class NekoPluginBase:  # type: ignore[no-redef]
        def __init__(self, ctx=None):
            self.ctx = ctx


@neko_plugin
class ZeldaPlugin(NekoPluginBase):
    """《林悠怡传说》插件入口类。"""

    def __init__(self, ctx: Any = None) -> None:
        super().__init__(ctx)
        self._root = Path(__file__).resolve().parent

    @plugin_entry(
        id="game_info",
        name=tr("entries.game_info.name", default="游戏版本与信息"),
        description=tr("entries.game_info.description", default="返回《林悠怡传说》当前版本与入口路径。"),
    )
    def game_info(self, **_kwargs: Any) -> Any:
        game_entry = self._root / "static" / "game" / "town" / "title.html"
        return Ok({
            "game": "林悠怡传说",
            "version": "0.0.1",
            "ready": game_entry.is_file(),
            "ui": "/plugin/neko_zelda/ui/",
        })
