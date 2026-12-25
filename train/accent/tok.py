import base64,json,tiktoken
r={base64.b64decode(a):int(b) for a,b in (l.split() for l in open('/tmp/ow/openai_whisper-20250625/whisper/assets/multilingual.tiktoken') if l.strip())}
e=tiktoken.Encoding('w',pat_str=r"""'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+""",mergeable_ranks=r,special_tokens={})
o={'_pre':[50258,50259,50359,50363]}
for l in open('/home/claude/bench/train.txt').read().strip().split('\n'): o[l]=e.encode(' '+l[0].upper()+l[1:]+'.')
json.dump(o,open('/home/claude/bench/tok.json','w')); print(o[l],len(o))
