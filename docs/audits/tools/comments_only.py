"""Exit 0 when the changes from a base commit (first argument, default HEAD) to the working tree touch comments only.

Strips comments from both versions of every changed file (TS/JS: // and /* */, skipping
string and template literals; CSS: /* */; shell: # lines; HTML: <!-- -->) and compares
the code that is left, ignoring blank lines and trailing spaces.
"""
import subprocess, sys

def strip_c_like(src, line_comments=True):
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c in "\"'`" and line_comments:
            q = c; j = i + 1
            while j < n and src[j] != q:
                j += 2 if src[j] == "\\" else 1
            out.append(src[i:j + 1]); i = j + 1
        elif src.startswith("/*", i):
            j = src.find("*/", i + 2); i = n if j < 0 else j + 2
        elif line_comments and src.startswith("//", i) and (i == 0 or src[i - 1] != ":"):
            # a regex literal like /^.*\// is not a comment: only treat // as one after code
            # punctuation or whitespace
            prev = src[i - 1] if i else "\n"
            if prev in " \t\n;{}(),":
                j = src.find("\n", i); i = n if j < 0 else j
            else:
                out.append(c); i += 1
        else:
            out.append(c); i += 1
    return "".join(out)

def strip(path, text):
    if path.endswith((".ts", ".js", ".mjs")): return strip_c_like(text)
    if path.endswith(".css"): return strip_c_like(text, line_comments=False)
    if path.endswith(".sh"):
        return "\n".join(l for l in text.split("\n") if not l.lstrip().startswith("#") or l.startswith("#!"))
    if path.endswith(".html"):
        import re; return re.sub(r"<!--.*?-->", "", text, flags=re.S)
    raise SystemExit(f"unknown file type: {path}")

def norm(t):
    return [l.rstrip() for l in t.split("\n") if l.strip()]

root = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip()
base = sys.argv[1] if len(sys.argv) > 1 else "HEAD"
files = subprocess.run(["git", "diff", "--name-only", base], cwd=root, capture_output=True, text=True).stdout.split()
bad = 0
for f in files:
    old = subprocess.run(["git", "show", f"{base}:{f}"], cwd=root, capture_output=True, text=True).stdout
    new = open(f"{root}/{f}").read()
    same = norm(strip(f, old)) == norm(strip(f, new))
    print(("ok   " if same else "CODE ") + f)
    bad += not same
sys.exit(1 if bad else 0)
