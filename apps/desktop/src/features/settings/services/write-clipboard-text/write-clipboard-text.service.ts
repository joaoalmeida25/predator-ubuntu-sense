export const writeClipboardText = async (text: string): Promise<void> => {
  await navigator.clipboard.writeText(text);
};
