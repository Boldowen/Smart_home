Run:
python3 -m http.server 8000

Open:
http://localhost:8000

If the page is blank:
1. Hard refresh with Ctrl+Shift+R
2. Open DevTools -> Console
3. Make sure index.html contains:
   <script type="module" src="./app.js"></script>
