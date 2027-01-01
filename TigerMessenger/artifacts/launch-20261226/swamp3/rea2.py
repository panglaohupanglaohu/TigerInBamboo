exec(open('../delegate.py').read().split("if __name__")[0].replace('max_tokens=1600','max_tokens=3500,chat_template_kwargs={"enable_thinking":False}'))
s=pathlib.Path('../../../../townscaper-web/REACode/src/barycentric.js').read_text()
s=s[s.index('function sub('):s.index('/** 反算')]
ask('审查 REACode 原始JS片段。给出两个能直接复现误判的输入、实际权重和最小修复建议。区分调用方责任和公式错误，勿猜测实际项目是否触发。再比较一个待审变体将p1中的sub换成add，能否合入？给一个具体反例和两版权重。简明中文。\n'+s,'rea2')
