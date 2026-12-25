cd /home/claude/game
curl -s -o /dev/null http://127.0.0.1:5173/ || (nohup npx vite --port 5173 --host 127.0.0.1 >/tmp/vite.log 2>&1 &)
curl -s -o /dev/null http://127.0.0.1:8099/ || (cd dist && nohup python3 -m http.server 8099 >/tmp/h.log 2>&1 &)
pgrep -f brk/b.mjs >/dev/null || (nohup node /tmp/brk/b.mjs >/tmp/b.log 2>&1 &)
sleep 3
