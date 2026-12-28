// Follows the chat app's theme, fonts and safe edges, for every screen.
import { applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type App } from "@modelcontextprotocol/ext-apps";

export function followHost(app: App): void {
	const context = app.getHostContext();
	if (!context) return;
	if (context.theme) applyDocumentTheme(context.theme);
	if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
	if (context.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
	const inset = context.safeAreaInsets;
	if (inset) document.body.style.padding = `${inset.top}px ${inset.right}px ${inset.bottom}px ${inset.left}px`;
}
