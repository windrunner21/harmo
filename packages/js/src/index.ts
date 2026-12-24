import { initButton } from "./button.ts";
import { initCalendar } from "./calendar.ts";
import { initCheckbox } from "./checkbox.ts";
import { initCombobox } from "./combobox.ts";
import { initCommandMenu } from "./command-menu.ts";
import { initComposer } from "./composer.ts";
import { initConversation } from "./conversation.ts";
import { initCopy } from "./copy.ts";
import { initDateFilter } from "./date-filter.ts";
import { initDatePicker } from "./date-picker.ts";
import { initDialog } from "./dialog.ts";
import { initDropZone } from "./drop-zone.ts";
import { initDropdownMenu } from "./dropdown-menu.ts";
import { initFileInput } from "./file-input.ts";
import { initFileList } from "./file-list.ts";
import { initFilterBar } from "./filter-bar.ts";
import { initFilterChip } from "./filter-chip.ts";
import { initFilters } from "./filters.ts";
import { initFooter } from "./footer.ts";
import { initHeader } from "./header.ts";
import { initHighlight } from "./highlight.ts";
import { initLanguagePicker } from "./language-picker.ts";
import { initLauncher } from "./launcher.ts";
import { initListbox } from "./listbox.ts";
import { initMentions } from "./mentions.ts";
import { initMenuButton } from "./menu-button.ts";
import { initNavigationMenu } from "./navigation-menu.ts";
import { initOtpInput } from "./otp-input.ts";
import { initPassword } from "./password.ts";
import { initPopup } from "./popup.ts";
import { initSearch } from "./search.ts";
import { initSelect } from "./select.ts";
import { initSidebar } from "./sidebar.ts";
import { initTableOfContents } from "./table-of-contents.ts";
import { initTable } from "./table.ts";
import { initTabs } from "./tabs.ts";
import { initTagList } from "./tag-list.ts";
import { initTag } from "./tag.ts";
import { initTextArea } from "./textarea.ts";
import { initTimePicker } from "./time-picker.ts";
import { initToaster } from "./toast.ts";
import { initTooltip } from "./tooltip.ts";
import { Disposer, queryAll, type Cleanup } from "./types.ts";

export { changeButtonWidth, initButton, setButtonLoading } from "./button.ts";
export { initCalendar, setCalendarDate, type CalendarDateDetail } from "./calendar.ts";
export { initCheckbox } from "./checkbox.ts";
export { initCombobox, setComboboxValue, type ComboboxChangeDetail } from "./combobox.ts";
export { initCommandMenu, type CommandSelectDetail } from "./command-menu.ts";
export { initComposer, setComposerReplying, type ComposerSubmitDetail } from "./composer.ts";
export { initConversation } from "./conversation.ts";
export { initCopy } from "./copy.ts";
export { initDateFilter, type DateFilterRange } from "./date-filter.ts";
export { initDatePicker, setDatePickerValue, type DatePickerChangeDetail } from "./date-picker.ts";
export { closeDialog, initDialog } from "./dialog.ts";
export { watchFileDrop, type FileDropOptions, type FileDropState } from "./drag-files.ts";
export { initDropZone, type FilesEventDetail } from "./drop-zone.ts";
export { initDropdownMenu } from "./dropdown-menu.ts";
export { initFileInput } from "./file-input.ts";
export { initFileList, removeFileListRow } from "./file-list.ts";
export { initFilterBar, type FilterBarDetail } from "./filter-bar.ts";
export { initFilterChip, type FilterChipDetail } from "./filter-chip.ts";
export { initFilters } from "./filters.ts";
export { initFooter } from "./footer.ts";
export { initHeader } from "./header.ts";
export { initHighlight, redrawHighlight } from "./highlight.ts";
export { initLanguagePicker, type LanguageChangeDetail } from "./language-picker.ts";
export { initLauncher, type LauncherToggleDetail } from "./launcher.ts";
export { initListbox } from "./listbox.ts";
export { initMentions, type MentionSelectDetail } from "./mentions.ts";
export { initMenuButton } from "./menu-button.ts";
export { initNavigationMenu } from "./navigation-menu.ts";
export { initOtpInput, type OtpCompleteDetail } from "./otp-input.ts";
export { initPassword } from "./password.ts";
export { initPopup } from "./popup.ts";
export { initSearch } from "./search.ts";
export { initSelect, setSelectValue, type SelectChangeDetail } from "./select.ts";
export { initSidebar, type SidebarCollapseDetail } from "./sidebar.ts";
export { initTableOfContents } from "./table-of-contents.ts";
export { initTable } from "./table.ts";
export { initTabs } from "./tabs.ts";
export { initTagList } from "./tag-list.ts";
export { initTag, type TagRemoveDetail } from "./tag.ts";
export { initTextArea } from "./textarea.ts";
export { initTimePicker, type TimePickerChangeDetail } from "./time-picker.ts";
export {
  dismissToast,
  initToaster,
  toast,
  type ToastAction,
  type ToasterController,
  type ToasterIcons,
  type ToasterOptions,
  type ToastOptions,
  type ToastStatus,
} from "./toast.ts";
export { initTooltip } from "./tooltip.ts";
export type { Cleanup } from "./types.ts";

/**
 * Initializes every Harmo behavior inside `root` (defaults to `document`) and
 * returns a single teardown function. Safe to call repeatedly after DOM swaps
 * (e.g. HTMX, Turbo, Livewire, Blood `pkg/http` partials): elements already
 * initialized are skipped automatically.
 */
export function initHarmo(root: ParentNode = document): Cleanup {
  const disposer = new Disposer();
  disposer.add(initButton(root));
  disposer.add(initPopup(root));
  disposer.add(initListbox(root));
  disposer.add(initSelect(root));
  disposer.add(initLanguagePicker(root));
  disposer.add(initCombobox(root));
  disposer.add(initCommandMenu(root));
  disposer.add(initDropdownMenu(root));
  disposer.add(initDialog(root));
  disposer.add(initTabs(root));
  disposer.add(initTooltip(root));
  disposer.add(initSearch(root));
  disposer.add(initCopy(root));
  disposer.add(initPassword(root));
  disposer.add(initOtpInput(root));
  disposer.add(initCheckbox(root));
  disposer.add(initTextArea(root));
  disposer.add(initHighlight(root));
  disposer.add(initMentions(root));
  disposer.add(initCalendar(root));
  disposer.add(initDatePicker(root));
  disposer.add(initTimePicker(root));
  disposer.add(initFilterChip(root));
  disposer.add(initDateFilter(root));
  disposer.add(initFilters(root));
  disposer.add(initFilterBar(root));
  disposer.add(initTag(root));
  disposer.add(initTagList(root));
  disposer.add(initDropZone(root));
  disposer.add(initFileInput(root));
  disposer.add(initFileList(root));
  disposer.add(initTable(root));
  disposer.add(initSidebar(root));
  disposer.add(initNavigationMenu(root));
  disposer.add(initMenuButton(root));
  disposer.add(initHeader(root));
  disposer.add(initFooter(root));
  disposer.add(initTableOfContents(root));
  disposer.add(initLauncher(root));
  disposer.add(initConversation(root));
  disposer.add(initComposer(root));
  for (const toaster of queryAll<HTMLElement>(root, ".htoaster")) {
    disposer.add(initToaster(toaster).destroy);
  }
  return disposer.dispose;
}
