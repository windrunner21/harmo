// The playground's table of contents, shared by the HTML and React.

export interface CatalogEntry {
  slug: string;
  title: string;
  purpose: string;
}

export interface CatalogGroup {
  title: string;
  // A group of patterns, whose docs are in docs/patterns rather than
  // docs/components.
  patterns?: true;
  entries: CatalogEntry[];
}

const groups: CatalogGroup[] = [
  {
    title: "Actions",
    entries: [
      {
        slug: "button",
        title: "Button",
        purpose:
          "An action, as a button or as a link styled like one, or held to confirm one that's hard to undo.",
      },
      {
        slug: "copy",
        title: "Copy Button",
        purpose:
          "Copies text, such as a link or an ID, and says so in place; or shares a link through the device's share sheet.",
      },
      {
        slug: "link",
        title: "Link",
        purpose: "Navigation, inside text or on its own.",
      },
    ],
  },
  {
    title: "Data",
    entries: [
      {
        slug: "date-filter",
        title: "Date Filter",
        purpose: "A chip that filters a list by date: in the last days, on a day, between two, after or before.",
      },
      {
        slug: "filter-bar",
        title: "Filter Bar",
        purpose: "Quick filters above a list, as a row of cards that each show how many items they'd leave.",
      },
      {
        slug: "filter-chip",
        title: "Filter Chip",
        purpose:
          "Narrows a list or table: a dashed chip that opens a Popup and shows what's chosen.",
      },
      {
        slug: "filters",
        title: "Filters",
        purpose: "A row of filter chips above a list, with the rest behind More filters, and a way to reset them all.",
      },
      {
        slug: "selection-bar",
        title: "Selection Bar",
        purpose: "What's selected in a list and what can be done with it: a count, a way to deselect, then the actions.",
      },
      {
        slug: "table",
        title: "Table",
        purpose: "Rows and columns of data, with selecting, links, choosing columns, and pages.",
      },
      {
        slug: "toolbar",
        title: "Toolbar",
        purpose: "Above a list: filters at the start and controls at the end.",
      },
    ],
  },
  {
    title: "Display",
    entries: [
      {
        slug: "accordion",
        title: "Accordion",
        purpose:
          "Items that each show or hide their content, such as questions and their answers, one open at a time or several.",
      },
      {
        slug: "avatar",
        title: "Avatar",
        purpose: "A round user image, or a placeholder when there is none.",
      },
      {
        slug: "badge",
        title: "Badge",
        purpose: "A count that asks to be looked at, such as unread messages, or a dot where there's something new.",
      },
      {
        slug: "card",
        title: "Card",
        purpose:
          "A frame around a group of content: tinted, raised, or ghost; with a title, an icon, a description, and a chevron.",
      },
      {
        slug: "showcase-card",
        title: "Showcase Card",
        purpose:
          "A card that shows where it leads: media on a dashed grid, a title, and an action line that comes up as it's hovered.",
      },
      {
        slug: "conversation",
        title: "Conversation",
        purpose: "The scrolling log a chat's Messages are in: it stays at the latest, with Jump to latest when you've scrolled up.",
      },
      {
        slug: "message",
        title: "Message",
        purpose: "One message in a conversation: yours, the assistant's, or a line from the conversation itself, with its time, actions, and files.",
      },
      {
        slug: "prose",
        title: "Prose",
        purpose: "Formatted text, such as an assistant's reply or a note: paragraphs, headings, lists, quotes, code, and links.",
      },
      {
        slug: "section",
        title: "Section",
        purpose:
          "A part of a page: its title, a description, and actions, over its content.",
      },
      {
        slug: "kbd",
        title: "Kbd",
        purpose: "A key or shortcut, such as Enter or ⌘K.",
      },
      {
        slug: "status",
        title: "Status",
        purpose:
          "What state something is in, such as a ticket or a campaign run.",
      },
      {
        slug: "stat",
        title: "Stat",
        purpose:
          "A number to watch: its label, how it has changed, the number, and a caption, alone or as tiles on a tray.",
      },
      {
        slug: "tag",
        title: "Tag",
        purpose:
          "What something is: a label such as a ticket tag or “Test run”.",
      },
      {
        slug: "tag-list",
        title: "Tag List",
        purpose:
          "Tags in one row: those that fit, then “+N” for the rest.",
      },
    ],
  },
  {
    title: "Feedback",
    entries: [
      {
        slug: "banner",
        title: "Banner",
        purpose:
          "An inline notice: an icon, a message, and an optional action.",
      },
      {
        slug: "empty-state",
        title: "Empty State",
        purpose:
          "What shows where there's nothing yet: a list before its first item, a search with no results, or a page you can't see.",
      },
      {
        slug: "meter",
        title: "Meter",
        purpose:
          "How much of something on a fixed scale, such as password strength.",
      },
      {
        slug: "skeleton",
        title: "Skeleton",
        purpose:
          "A placeholder shaped like content that's loading, fading into the real UI on arrival and dimming stale regions while they revalidate.",
      },
      {
        slug: "spinner",
        title: "Spinner",
        purpose: "A loading indicator, sized to match what is loading.",
      },
      {
        slug: "toast",
        title: "Toast",
        purpose:
          "A short message at the edge of the window that goes away by itself, with an optional action.",
      },
    ],
  },
  {
    title: "Forms",
    entries: [
      {
        slug: "calendar",
        title: "Calendar",
        purpose: "A month of days to pick a date from, by pointer or keyboard, in the locale's language.",
      },
      {
        slug: "checkbox",
        title: "Checkbox",
        purpose: "A native checkbox with Harmo's appearance.",
      },
      {
        slug: "combobox",
        title: "Combobox",
        purpose: "A text field that filters a list as you type, to pick from it or be helped by it.",
      },
      {
        slug: "composer",
        title: "Composer",
        purpose: "Where a chat's message is written and sent: Send that turns into Stop, files to attach, commands, and editing a sent message.",
      },
      {
        slug: "date-picker",
        title: "Date Picker",
        purpose: "A date typed in the locale's order, or chosen from a Calendar it opens.",
      },
      {
        slug: "drop-zone",
        title: "Drop Zone",
        purpose: "An area that takes files dropped anywhere on it, with a frame that says where they'll go.",
      },
      {
        slug: "field",
        title: "Field",
        purpose:
          "Arranges and connects a label, description, control, and error message.",
      },
      {
        slug: "file-input",
        title: "File Input",
        purpose: "Picks one file for your app to upload, shows its name, and removes it.",
      },
      {
        slug: "file-list",
        title: "File List",
        purpose: "The files your app is holding or sending: rows or a thumbnail grid, with progress.",
      },
      {
        slug: "input",
        title: "Input",
        purpose:
          "Single-line native inputs: text, email, search, tel, url, and similar.",
      },
      {
        slug: "mentions",
        title: "Mentions",
        purpose: "A TextArea that lists suggestions as a trigger is typed, such as @ for people or / for commands.",
      },
      {
        slug: "otp-input",
        title: "OTP Input",
        purpose: "A one-time code from a message, such as a sign-in's second step, with a slot for each character.",
      },
      {
        slug: "password",
        title: "Password Input",
        purpose:
          "A password field with a show/hide toggle and an optional strength meter.",
      },
      {
        slug: "phone-input",
        title: "Phone Input",
        purpose: "A phone number, with a searchable country code, formatted as it's typed.",
      },
      {
        slug: "radio",
        title: "Radio",
        purpose: "A native radio with Harmo's appearance.",
      },
      {
        slug: "search",
        title: "Search",
        purpose: "A field for searching, with an optional clear button.",
      },
      {
        slug: "segmented",
        title: "Segmented Control",
        purpose: "One choice from a few options shown side by side.",
      },
      {
        slug: "select",
        title: "Select",
        purpose: "A form field that picks one or more options from a list.",
      },
      {
        slug: "settings",
        title: "Settings List",
        purpose:
          "Settings with a title, a description, and a control beside or under them.",
      },
      {
        slug: "switch",
        title: "Switch",
        purpose: "An on/off switch for settings that apply immediately.",
      },
      {
        slug: "textarea",
        title: "TextArea",
        purpose: "Multi-line text that grows as you type.",
      },
      {
        slug: "time-picker",
        title: "Time Picker",
        purpose: "A time of day, chosen from columns of hours and minutes, on the locale's clock.",
      },
    ],
  },
  {
    title: "Icons",
    entries: [
      {
        slug: "chevron-to-arrow",
        title: "ChevronToArrow",
        purpose:
          "A chevron that turns into an arrow while its link or button is hovered or focused.",
      },
      {
        slug: "expand-chevron",
        title: "Expand Chevron",
        purpose:
          "A chevron that folds from down to up while its control is expanded.",
      },
      {
        slug: "icons",
        title: "Icons",
        purpose:
          "SVG icons placed next to text in buttons, links, and breadcrumbs.",
      },
    ],
  },
  {
    title: "Navigation",
    entries: [
      {
        slug: "account-menu",
        title: "Account Menu",
        purpose: "Who's signed in and the account they're in, opening a menu of what's theirs, such as at the top of a sidebar.",
      },
      {
        slug: "breadcrumb",
        title: "Breadcrumb",
        purpose: "A navigation trail ending at the current page.",
      },
      {
        slug: "command-menu",
        title: "Command Menu",
        purpose:
          "Places to go and things to do, found by typing: under a search field, or in a dialog.",
      },
      {
        slug: "footer",
        title: "Footer",
        purpose: "The foot of a site's or an app's pages: its brand, groups of links that fold on a phone, and the small print.",
      },
      {
        slug: "header",
        title: "Header",
        purpose: "The bar across the top of a page or an app, which stays, scrolls away, or hides as you scroll down.",
      },
      {
        slug: "language-picker",
        title: "Language Picker",
        purpose: "Switches the language a site or app is in, with each language named in its own.",
      },
      {
        slug: "menu-button",
        title: "Menu Button",
        purpose:
          "Three bars that turn into a cross, for opening a site's menu on a phone.",
      },
      {
        slug: "navigation-menu",
        title: "Navigation Menu",
        purpose:
          "A site's main navigation: links, and triggers that open a panel that resizes as you move between them.",
      },
      {
        slug: "pagination",
        title: "Pagination",
        purpose:
          "Moves through a list shown a page at a time: Previous and Next, and the page numbers if you show them.",
      },
      {
        slug: "sidebar",
        title: "Sidebar",
        purpose:
          "An app's navigation down the side: groups of links with icons, collapsing to the icons alone.",
      },
      {
        slug: "table-of-contents",
        title: "Table of Contents",
        purpose: "The headings of a long page, beside it, with the one you've reached marked.",
      },
      {
        slug: "tabs",
        title: "Tabs",
        purpose:
          "Switches between sibling pages or panels, with a sliding hover pill and underline.",
      },
    ],
  },
  {
    title: "Overlays",
    entries: [
      {
        slug: "dialog",
        title: "Dialog",
        purpose:
          "A modal window for a task or a decision, opened by a button, code, or a link.",
      },
      {
        slug: "drawer",
        title: "Drawer",
        purpose:
          "A modal panel at the window's edge for a form or details, with an optional preview beside it.",
      },
      {
        slug: "dropdown-menu",
        title: "Dropdown Menu",
        purpose: "A list of actions and links that a button opens, such as a row's More or a header's Create.",
      },
      {
        slug: "launcher",
        title: "Launcher",
        purpose: "A round button in the page's corner that opens a panel above it, such as a support chat, with a count of what's new.",
      },
      {
        slug: "listbox",
        title: "Listbox",
        purpose:
          "The option list inside a popup, with groups, search, and multiple selection.",
      },
      {
        slug: "popup",
        title: "Popup",
        purpose: "A floating surface for option lists and small panels.",
      },
      {
        slug: "tooltip",
        title: "Tooltip",
        purpose: "A short description shown on hover and keyboard focus.",
      },
    ],
  },
  {
    title: "Patterns",
    patterns: true,
    entries: [
      {
        slug: "sign-in-form",
        title: "Sign-in Form",
        purpose:
          "Signs someone in with their email and password, with a link to reset the password.",
      },
      {
        slug: "sign-up-form",
        title: "Sign-up Form",
        purpose:
          "Creates an account with a name, an email, and a password, or with another account, such as Google.",
      },
      {
        slug: "reset-password",
        title: "Reset Password",
        purpose:
          "Sends a link to reset a forgotten password, then sets a new one.",
      },
      {
        slug: "account-forms",
        title: "Account Forms",
        purpose:
          "Signs someone in, creates an account, or sends a link to reset a password, switching between the three forms in place, such as in a Dialog.",
      },
      {
        slug: "verify-code",
        title: "Verify Code",
        purpose:
          "Asks for a one-time code, such as a sign-in's second step or one that confirms an email, with a new code a moment later.",
      },
      {
        slug: "chat",
        title: "Chat",
        purpose:
          "A conversation with an assistant: an AI chat that fills the page, a copilot beside your app's content, or a support chat that opens from a corner.",
      },
      {
        slug: "footers",
        title: "Footers",
        purpose:
          "The foot of a page: a site's, with groups of links that fold on a phone; one with a newsletter sign-up; or a sign-in page's.",
      },
      {
        slug: "headers",
        title: "Headers",
        purpose:
          "The bar across the top: a site's, with a menu that slides in under it on a phone; an app's, beside its sidebar, with search, notifications, and Create; or a sign-in page's.",
      },
      {
        slug: "globe",
        title: "Globe",
        purpose:
          "The world in dots, turning slowly, with routes arcing between places, such as a site's hero or where your deliveries go.",
      },
      {
        slug: "kanban",
        title: "Kanban",
        purpose:
          "A board of columns whose cards are dragged from one to another, or moved from each card's menu, such as tasks or support tickets.",
      },
      {
        slug: "contact-form",
        title: "Contact Form",
        purpose:
          "Lets people reach your team: a message, a sales inquiry, a support request, and more.",
      },
    ],
  },
];

const byTitle = (a: { title: string }, b: { title: string }) =>
  a.title.localeCompare(b.title, "en");

export const catalog: CatalogGroup[] = groups
  .map((group) => ({ ...group, entries: [...group.entries].sort(byTitle) }))
  .sort(byTitle);
