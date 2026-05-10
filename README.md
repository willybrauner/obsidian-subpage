# Obsidian Subpage

Create Notion-style subpages directly from the editor with a `/page` or `/base` command.

## How it works

Type `/page` anywhere in a note, then type a name and press Enter. The plugin will:

1. Move your current note into its own folder if it isn't already (e.g. `My Note.md` → `My Note/My Note.md`)
2. Create a subfolder and a new note inside it (`My Note/my-subpage/my-subpage.md`)
3. Insert a Markdown link to the new note at the cursor position
4. Open the new note immediately

### Commands

| Command        | Creates                                                             |
|----------------|---------------------------------------------------------------------|
| `/page <name>` | A Markdown subpage (`.md`)                                          |
| `/base <name>` | A Bases file (`.base`) pre-configured to show files in its folder   |

## Installation

### From the Community Plugin list

1. Open **Settings → Community plugins → Browse**
2. Search for **Subpage**
3. Install and enable

### Manual

Copy `main.js`, `styles.css`, and `manifest.json` to `<vault>/.obsidian/plugins/obsidian-subpage/`.

## Development

```bash
npm install
npm run dev    # watch mode
npm run build  # production build
npm run lint
```

## Releasing

1. Update `manifest.json` and run `npm version patch|minor|major`
2. Push the resulting tag — a GitHub release with the built artifacts is created automatically if you have the release workflow configured.
