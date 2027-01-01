from delegate import ask
ask("""修复游戏index.html启动时提前点击丢失问题。只输出两个JS片段，用单独一行 // READY 分隔。第一个插在HTML底部普通script，在模块加载前监听#start-btn，早点击时记录意图并显示“正在准备旅程…”防重，第二个在模块await import成功后，解除监听，恢复按钮，在#intro没有hidden类时仅补一次click()。跨脚本用window，不能阻止游戏已有监听器。只输出JS，最多15行。""","start")
