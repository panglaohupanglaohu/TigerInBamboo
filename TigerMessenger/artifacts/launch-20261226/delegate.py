import json,urllib.request,pathlib
def ask(task,name):
 d=dict(model="Glimmer-1.5",messages=[dict(role="user",content=task)],temperature=0.1,max_tokens=1600)
 pathlib.Path(name+'.request.json').write_text(json.dumps(d,ensure_ascii=False))
 r=json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:18081/v1/chat/completions',data=json.dumps(d).encode(),headers={'Content-Type':'application/json'}),timeout=300))
 pathlib.Path(name+'.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
 print(r['choices'][0]['message']['content'])
if __name__=='__main__':
 ask("""你负责修改 TigerMessenger 松风栈道工具栏。1450宽返回按钮独占一行最左侧，窄屏工具栏换行会遮住大部分游戏。只输出可插入模板字符串的纯CSS，不要代码围栏。仅作用于 #shore-live .trail-actions (已是flex wrap align center gap8 padding12px 16px，内联样式)，直接子元素依次为10个操作按钮、a试玩链接、span状态、最后button返回。宽屏让返回在首行右端，状态在第二行，按钮统一紧凑；窄屏最大高度35dvh可触摸滚动且返回优先可见。不破坏hidden属性、内联display:none或flex。""",'toolbar')
