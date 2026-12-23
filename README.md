# Rockpool website

The site for [Rockpool](https://github.com/treatwashere/betterbrowos), a browser extension that turns every new tab into a desktop. Plain HTML, CSS and JavaScript, with no build step.

## Change the download link

Open `index.html`, search for `PUT YOUR DOWNLOAD LINK HERE` and replace the link below it. Every Download button uses it.

## Host it

- **Vercel:** import this repo, choose **Other** as the framework and leave the build command empty.
- **GitHub Pages:** go to Settings > Pages and deploy from the `main` branch, root folder.

To view it on your computer, use a local server such as `python3 -m http.server`. The live preview doesn't load if you double-click `index.html`.

## Update the live preview

`demo` is a copy of the extension, adjusted to run on a web page. After changing Rockpool, run `./build-demo.sh path/to/betterbrowos`. Edit `demo-boot.js`, not `demo/boot.js`, because the script replaces the `demo` folder.
