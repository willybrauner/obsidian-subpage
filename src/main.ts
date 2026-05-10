import {
	App,
	Editor,
	EditorPosition,
	EditorSuggest,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	Notice,
	Plugin,
	TFile,
	normalizePath,
} from 'obsidian';

interface SubpageSuggestion {
	title: string;
	slug: string;
}

interface TriggerConfig {
	// The word after the slash, e.g. "page" or "base"
	keyword: string;
	// Label shown in the suggestion dropdown
	label: string;
	// Placeholder hint when no name has been typed yet
	hint: string;
	// File extension for the created file, defaults to "md"
	extension?: string;
	// Initial file content; defaults to empty
	initialContent?: string;
}

class SubpageSuggest extends EditorSuggest<SubpageSuggestion> {
	private plugin: SubpagePlugin;
	private config: TriggerConfig;
	private triggerRe: RegExp;

	constructor(app: App, plugin: SubpagePlugin, config: TriggerConfig) {
		super(app);
		this.plugin = plugin;
		this.config = config;
		this.limit = 1;
		this.triggerRe = new RegExp(`\\/${config.keyword}(?:\\s+(.*))?$`);
	}

	onTrigger(cursor: EditorPosition, editor: Editor, _file: TFile): EditorSuggestTriggerInfo | null {
		const lineUpToCursor = editor.getLine(cursor.line).substring(0, cursor.ch);
		const match = lineUpToCursor.match(this.triggerRe);
		if (!match) return null;

		return {
			start: { line: cursor.line, ch: cursor.ch - match[0].length },
			end: cursor,
			query: match[1] ?? '',
		};
	}

	getSuggestions(context: EditorSuggestContext): SubpageSuggestion[] {
		const title = context.query.trim();
		return [{ title, slug: title ? title : '' }];
	}

	renderSuggestion(value: SubpageSuggestion, el: HTMLElement): void {
		el.addClass('subpage-suggestion');
		if (!value.title) {
			el.createEl('span', { text: this.config.hint, cls: 'subpage-hint' });
			return;
		}
		const wrap = el.createDiv({ cls: 'subpage-item' });
		wrap.createEl('span', { text: `${this.config.label} `, cls: 'subpage-label' });
		wrap.createEl('strong', { text: value.title });
		wrap.createEl('span', { text: ` (${value.slug}/)`, cls: 'subpage-slug' });
	}

	selectSuggestion(value: SubpageSuggestion, _evt: MouseEvent | KeyboardEvent): void {
		const ctx = this.context;
		if (!ctx || !value.title || !ctx.file) return;
		const { initialContent = '', extension = 'md' } = this.config;
		void this.plugin
			.createSubpage(value.title, value.slug, extension, initialContent, ctx.file, ctx.editor, ctx.start, ctx.end)
			.catch(e => new Notice(`Subpage: ${e instanceof Error ? e.message : String(e)}`));
	}
}

export default class SubpagePlugin extends Plugin {
	async onload() {
		this.registerEditorSuggest(
			new SubpageSuggest(this.app, this, {
				keyword: 'page',
				label: 'Create subpage',
				hint: 'Subpage — type a name…',
			})
		);
		this.registerEditorSuggest(
			new SubpageSuggest(this.app, this, {
				keyword: 'base',
				label: 'Create sub base',
				hint: 'Sub base — type a name…',
				extension: 'base',
				initialContent: 'filters:\n  and:\n    - file.inFolder(this.file.folder)\n    - file.ext != "base"\nviews:\n  - type: table\n    name: Table\n',
			})
		);
	}

	private async ensureInOwnFolder(currentFile: TFile): Promise<string> {
		const noteBasename = currentFile.basename;

		const parts      = currentFile.path.split('/');
		const parentDir  = parts.slice(0, -1).join('/');
		const parentName = parts.length >= 2 ? parts[parts.length - 2] : '';

		if (parentName === noteBasename) {
			return parentDir;
		}

		const newFolderPath = parentDir ? `${parentDir}/${noteBasename}` : noteBasename;
		const newFilePath   = `${newFolderPath}/${noteBasename}.md`;

		const conflict = this.app.vault.getAbstractFileByPath(newFilePath);
		if (conflict instanceof TFile) {
			throw new Error(`Cannot move "${noteBasename}.md": "${newFilePath}" already exists.`);
		}

		if (!this.app.vault.getAbstractFileByPath(newFolderPath)) {
			await this.app.vault.createFolder(newFolderPath);
		}

		await this.app.fileManager.renameFile(currentFile, newFilePath);
		new Notice(`Moved "${noteBasename}.md" → ${newFolderPath}/`);

		return newFolderPath;
	}

	async createSubpage(
		title: string,
		slug: string,
		extension: string,
		initialContent: string,
		currentFile: TFile,
		editor: Editor,
		start: EditorPosition,
		end: EditorPosition,
	): Promise<void> {
		const parentPath = await this.ensureInOwnFolder(currentFile);
		const folderPath = normalizePath(parentPath ? `${parentPath}/${slug}` : slug);
		const filePath   = normalizePath(`${folderPath}/${slug}.${extension}`);

		let subpageFile: TFile;
		const existing = this.app.vault.getAbstractFileByPath(filePath);
		if (existing instanceof TFile) {
			subpageFile = existing;
		} else {
			if (!this.app.vault.getAbstractFileByPath(folderPath)) {
				await this.app.vault.createFolder(folderPath);
			}
			subpageFile = await this.app.vault.create(filePath, initialContent);
		}

		const link = this.app.fileManager.generateMarkdownLink(
			subpageFile,
			currentFile.path,
			undefined,
			title
		);
		editor.replaceRange(link, start, end);

		await this.app.workspace.getLeaf(false).openFile(subpageFile);
	}
}
