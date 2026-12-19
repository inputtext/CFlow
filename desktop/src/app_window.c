#include "app_window.h"

#include <gtksourceview/gtksource.h>
#include <gio/gio.h>
#include <glib/gstdio.h>

typedef enum {
    CFLOW_LANGUAGE_C = 0,
    CFLOW_LANGUAGE_CPP = 1
} CflowLanguage;

typedef struct {
    GtkWidget *window;
    GtkSourceBuffer *source_buffer;
    GtkWidget *source_view;
    GtkWidget *output_view;
    GtkWidget *file_label;
    GtkWidget *status_label;
    GtkWidget *build_button;
    GtkDropDown *language_dropdown;
    gchar *current_file;
    GSubprocess *build_process;
} CflowWindowState;

typedef struct {
    CflowWindowState *state;
    gboolean save;
} FileDialogContext;

static void
free_window_state(gpointer user_data)
{
    CflowWindowState *state = user_data;
    g_clear_object(&state->build_process);
    g_free(state->current_file);
    g_free(state);
}

static const gchar *STARTER_SOURCE =
    "#include <stdio.h>\n"
    "\n"
    "int main(void)\n"
    "{\n"
    "    int answer = 42;\n"
    "    printf(\"Hello from C·FLOW: %d\\n\", answer);\n"
    "    return 0;\n"
    "}\n";

static const gchar *APP_CSS =
    "window.cflow-window { background: #0e1118; color: #e6eaf2; }"
    "headerbar { background: #151a24; border-bottom: 1px solid #272e3b; min-height: 48px; }"
    ".app-title { color: #f2f5fa; font-size: 15px; font-weight: 800; }"
    ".app-subtitle { color: #8994a8; font-size: 10px; letter-spacing: 1.2px; }"
    ".toolbar-button { background: #202735; color: #dce4f0; border: 1px solid #30394a; border-radius: 8px; padding: 7px 12px; }"
    ".build-button { background: #6d7cff; color: #ffffff; border: 1px solid #8290ff; border-radius: 8px; padding: 7px 16px; font-weight: 700; }"
    ".sidebar, .inspector { background: #141923; padding: 16px; }"
    ".sidebar { border-right: 1px solid #252c38; }"
    ".inspector { border-left: 1px solid #252c38; }"
    ".section-label { color: #8792a6; font-size: 10px; font-weight: 800; letter-spacing: 1.4px; }"
    ".muted { color: #8792a6; font-size: 11px; }"
    ".file-entry { background: #202735; color: #e0e7f2; border-radius: 7px; padding: 8px; }"
    ".editor-toolbar { background: #171d28; padding: 8px 12px; border-bottom: 1px solid #252c38; }"
    ".editor-shell { background: #10151e; }"
    ".cflow-editor { background: #10151e; color: #e2e8f2; font-family: 'Cascadia Code', 'Consolas', monospace; font-size: 13px; }"
    ".console-panel { background: #0b0f15; border-top: 1px solid #252c38; }"
    ".console-view { background: #0b0f15; color: #c5cfdd; font-family: 'Cascadia Code', 'Consolas', monospace; font-size: 12px; padding: 10px; }"
    ".pipeline-card { background: #1b2230; border: 1px solid #2a3343; border-radius: 9px; padding: 10px; }"
    ".pipeline-name { color: #e3e9f3; font-size: 12px; font-weight: 700; }"
    ".pipeline-state { color: #8792a6; font-size: 10px; }"
    ".status-strip { background: #151a24; border-top: 1px solid #252c38; padding: 5px 12px; }"
    ".status-text { color: #9ba7ba; font-size: 11px; }";

static void set_output(CflowWindowState *state, const gchar *message);
static void update_file_label(CflowWindowState *state);
static void set_source_language(CflowWindowState *state, CflowLanguage language);

static void
apply_css(void)
{
    GtkCssProvider *provider = gtk_css_provider_new();
    gtk_css_provider_load_from_data(provider, APP_CSS, -1);

    GdkDisplay *display = gdk_display_get_default();
    if (display != NULL) {
        gtk_style_context_add_provider_for_display(
            display,
            GTK_STYLE_PROVIDER(provider),
            GTK_STYLE_PROVIDER_PRIORITY_APPLICATION
        );
    }

    g_object_unref(provider);
}

static void
set_output(CflowWindowState *state, const gchar *message)
{
    GtkTextBuffer *buffer = gtk_text_view_get_buffer(
        GTK_TEXT_VIEW(state->output_view)
    );
    gtk_text_buffer_set_text(buffer, message != NULL ? message : "", -1);

    GtkTextIter end;
    gtk_text_buffer_get_end_iter(buffer, &end);
    gtk_text_view_scroll_to_iter(
        GTK_TEXT_VIEW(state->output_view),
        &end,
        0.0,
        FALSE,
        0.0,
        0.0
    );
}

static void
update_file_label(CflowWindowState *state)
{
    const gchar *name = state->current_file != NULL
        ? state->current_file
        : "Untitled.c";

    gchar *basename = g_path_get_basename(name);
    gboolean modified = gtk_text_buffer_get_modified(
        GTK_TEXT_BUFFER(state->source_buffer)
    );

    gchar *display = modified
        ? g_strdup_printf("%s  •", basename)
        : g_strdup(basename);

    gtk_label_set_text(GTK_LABEL(state->file_label), display);
    gtk_window_set_title(
        GTK_WINDOW(state->window),
        modified ? "C·FLOW Desktop — modified" : "C·FLOW Desktop"
    );

    g_free(display);
    g_free(basename);
}

static void
set_source_language(CflowWindowState *state, CflowLanguage language)
{
    const gchar *language_id = language == CFLOW_LANGUAGE_CPP ? "cpp" : "c";
    GtkSourceLanguageManager *manager =
        gtk_source_language_manager_get_default();
    GtkSourceLanguage *source_language =
        gtk_source_language_manager_get_language(manager, language_id);

    gtk_source_buffer_set_language(state->source_buffer, source_language);
    gtk_drop_down_set_selected(state->language_dropdown, (guint)language);
}

static CflowLanguage
detect_language_from_path(const gchar *path)
{
    gchar *lower = g_ascii_strdown(path, -1);
    gboolean is_cpp =
        g_str_has_suffix(lower, ".cc") ||
        g_str_has_suffix(lower, ".cpp") ||
        g_str_has_suffix(lower, ".cxx") ||
        g_str_has_suffix(lower, ".hpp") ||
        g_str_has_suffix(lower, ".hh") ||
        g_str_has_suffix(lower, ".hxx");

    g_free(lower);
    return is_cpp ? CFLOW_LANGUAGE_CPP : CFLOW_LANGUAGE_C;
}

static gchar *
get_editor_text(CflowWindowState *state)
{
    GtkTextIter start;
    GtkTextIter end;

    gtk_text_buffer_get_bounds(
        GTK_TEXT_BUFFER(state->source_buffer),
        &start,
        &end
    );

    return gtk_text_buffer_get_text(
        GTK_TEXT_BUFFER(state->source_buffer),
        &start,
        &end,
        FALSE
    );
}

static gboolean
save_to_path(CflowWindowState *state, const gchar *path)
{
    gchar *contents = get_editor_text(state);
    GError *error = NULL;

    gboolean saved = g_file_set_contents(path, contents, -1, &error);

    if (!saved) {
        gchar *message = g_strdup_printf(
            "Could not save file:\n%s",
            error != NULL ? error->message : "Unknown file error"
        );
        set_output(state, message);
        gtk_label_set_text(GTK_LABEL(state->status_label), "Save failed");
        g_free(message);
        g_clear_error(&error);
        g_free(contents);
        return FALSE;
    }

    g_free(state->current_file);
    state->current_file = g_strdup(path);
    gtk_text_buffer_set_modified(
        GTK_TEXT_BUFFER(state->source_buffer),
        FALSE
    );
    update_file_label(state);
    gtk_label_set_text(GTK_LABEL(state->status_label), "File saved");
    g_free(contents);
    return TRUE;
}

static void
open_from_path(CflowWindowState *state, const gchar *path)
{
    gchar *contents = NULL;
    gsize length = 0;
    GError *error = NULL;

    if (!g_file_get_contents(path, &contents, &length, &error)) {
        gchar *message = g_strdup_printf(
            "Could not open file:\n%s",
            error != NULL ? error->message : "Unknown file error"
        );
        set_output(state, message);
        gtk_label_set_text(GTK_LABEL(state->status_label), "Open failed");
        g_free(message);
        g_clear_error(&error);
        return;
    }

    gtk_text_buffer_set_text(
        GTK_TEXT_BUFFER(state->source_buffer),
        contents,
        (gint)length
    );
    gtk_text_buffer_set_modified(
        GTK_TEXT_BUFFER(state->source_buffer),
        FALSE
    );

    g_free(state->current_file);
    state->current_file = g_strdup(path);

    set_source_language(state, detect_language_from_path(path));
    update_file_label(state);
    gtk_label_set_text(GTK_LABEL(state->status_label), "Source file opened");
    set_output(state, "Source loaded. Select Build to compile the current buffer.");
    g_free(contents);
}

static void
on_file_dialog_response(
    GtkNativeDialog *native_dialog,
    gint response,
    gpointer user_data
)
{
    FileDialogContext *context = user_data;
    CflowWindowState *state = context->state;

    if (response == GTK_RESPONSE_ACCEPT) {
        GFile *file = gtk_file_chooser_get_file(
            GTK_FILE_CHOOSER(native_dialog)
        );

        if (file != NULL) {
            gchar *path = g_file_get_path(file);

            if (path != NULL) {
                if (context->save) {
                    save_to_path(state, path);
                } else {
                    open_from_path(state, path);
                }
                g_free(path);
            }

            g_object_unref(file);
        }
    }

    g_object_unref(native_dialog);
    g_object_unref(state->window);
    g_free(context);
}

static void
show_file_dialog(CflowWindowState *state, gboolean save)
{
    GtkFileChooserAction action = save
        ? GTK_FILE_CHOOSER_ACTION_SAVE
        : GTK_FILE_CHOOSER_ACTION_OPEN;

    GtkFileChooserNative *dialog = gtk_file_chooser_native_new(
        save ? "Save source file" : "Open source file",
        GTK_WINDOW(state->window),
        action,
        save ? "_Save" : "_Open",
        "_Cancel"
    );

    GtkFileFilter *filter = gtk_file_filter_new();
    gtk_file_filter_set_name(filter, "C and C++ source files");
    gtk_file_filter_add_pattern(filter, "*.c");
    gtk_file_filter_add_pattern(filter, "*.h");
    gtk_file_filter_add_pattern(filter, "*.cc");
    gtk_file_filter_add_pattern(filter, "*.cpp");
    gtk_file_filter_add_pattern(filter, "*.cxx");
    gtk_file_filter_add_pattern(filter, "*.hpp");
    gtk_file_chooser_add_filter(GTK_FILE_CHOOSER(dialog), filter);
    g_object_unref(filter);

    if (save) {
        const gchar *name = state->current_file != NULL
            ? state->current_file
            : "main.c";
        gchar *basename = g_path_get_basename(name);
        gtk_file_chooser_set_current_name(
            GTK_FILE_CHOOSER(dialog),
            basename
        );
        g_free(basename);
    }

    FileDialogContext *context = g_new0(FileDialogContext, 1);
    context->state = state;
    context->save = save;
    g_object_ref(state->window);

    g_signal_connect(
        dialog,
        "response",
        G_CALLBACK(on_file_dialog_response),
        context
    );

    gtk_native_dialog_show(GTK_NATIVE_DIALOG(dialog));
}

static void
on_open_clicked(GtkButton *button, gpointer user_data)
{
    (void)button;
    show_file_dialog(user_data, FALSE);
}

static void
on_save_clicked(GtkButton *button, gpointer user_data)
{
    (void)button;
    CflowWindowState *state = user_data;

    if (state->current_file != NULL) {
        save_to_path(state, state->current_file);
    } else {
        show_file_dialog(state, TRUE);
    }
}

static void
on_save_as_clicked(GtkButton *button, gpointer user_data)
{
    (void)button;
    show_file_dialog(user_data, TRUE);
}

static void
on_language_changed(GObject *object, GParamSpec *pspec, gpointer user_data)
{
    (void)object;
    (void)pspec;

    CflowWindowState *state = user_data;
    guint selected = gtk_drop_down_get_selected(state->language_dropdown);

    set_source_language(
        state,
        selected == CFLOW_LANGUAGE_CPP
            ? CFLOW_LANGUAGE_CPP
            : CFLOW_LANGUAGE_C
    );
}

static void
on_buffer_changed(GtkTextBuffer *buffer, gpointer user_data)
{
    (void)buffer;
    update_file_label(user_data);
}

static void
on_build_complete(
    GObject *source_object,
    GAsyncResult *result,
    gpointer user_data
)
{
    CflowWindowState *state = user_data;
    GSubprocess *process = G_SUBPROCESS(source_object);
    gchar *stdout_text = NULL;
    gchar *stderr_text = NULL;
    GError *error = NULL;

    gboolean communicated = g_subprocess_communicate_utf8_finish(
        process,
        result,
        &stdout_text,
        &stderr_text,
        &error
    );

    gboolean success = communicated && g_subprocess_get_successful(process);
    GString *message = g_string_new(NULL);

    if (stdout_text != NULL && *stdout_text != '\0') {
        g_string_append(message, stdout_text);
    }

    if (stderr_text != NULL && *stderr_text != '\0') {
        if (message->len > 0 && message->str[message->len - 1] != '\n') {
            g_string_append_c(message, '\n');
        }
        g_string_append(message, stderr_text);
    }

    if (error != NULL) {
        if (message->len > 0) {
            g_string_append_c(message, '\n');
        }
        g_string_append_printf(message, "Build process error: %s", error->message);
    }

    if (message->len > 0 && message->str[message->len - 1] != '\n') {
        g_string_append_c(message, '\n');
    }

    if (success) {
        g_string_append(
            message,
            "\nBuild succeeded. The executable was written to the C·FLOW cache directory."
        );
        gtk_label_set_text(GTK_LABEL(state->status_label), "Build succeeded");
    } else {
        g_string_append(
            message,
            "\nBuild failed. Review the diagnostics above."
        );
        gtk_label_set_text(GTK_LABEL(state->status_label), "Build failed");
    }

    set_output(state, message->str);
    gtk_widget_set_sensitive(state->build_button, TRUE);

    g_string_free(message, TRUE);
    g_free(stdout_text);
    g_free(stderr_text);
    g_clear_error(&error);
    g_clear_object(&state->build_process);

    g_object_unref(state->window);
}

static void
on_build_clicked(GtkButton *button, gpointer user_data)
{
    (void)button;
    CflowWindowState *state = user_data;

    if (state->build_process != NULL) {
        return;
    }

    guint selected = gtk_drop_down_get_selected(state->language_dropdown);
    gboolean is_cpp = selected == CFLOW_LANGUAGE_CPP;
    const gchar *compiler = is_cpp ? "clang++" : "clang";
    const gchar *standard = is_cpp ? "-std=c++20" : "-std=c17";
    const gchar *input_language = is_cpp ? "c++" : "c";

    gchar *source = get_editor_text(state);
    gchar *cache_dir = g_build_filename(
        g_get_user_cache_dir(),
        "cflow-desktop",
        "build",
        NULL
    );

    if (g_mkdir_with_parents(cache_dir, 0755) != 0) {
        gchar *message = g_strdup_printf(
            "Could not create build directory:\n%s",
            cache_dir
        );
        set_output(state, message);
        gtk_label_set_text(GTK_LABEL(state->status_label), "Build failed");
        g_free(message);
        g_free(source);
        g_free(cache_dir);
        return;
    }

#ifdef G_OS_WIN32
    const gchar *executable_name = "cflow-program.exe";
#else
    const gchar *executable_name = "cflow-program";
#endif

    gchar *output_path = g_build_filename(
        cache_dir,
        executable_name,
        NULL
    );

    GSubprocessLauncher *launcher = g_subprocess_launcher_new(
        G_SUBPROCESS_FLAGS_STDIN_PIPE |
        G_SUBPROCESS_FLAGS_STDOUT_PIPE |
        G_SUBPROCESS_FLAGS_STDERR_PIPE
    );

    if (state->current_file != NULL) {
        gchar *working_directory = g_path_get_dirname(state->current_file);
        g_subprocess_launcher_set_cwd(launcher, working_directory);
        g_free(working_directory);
    }

    GError *error = NULL;
    state->build_process = g_subprocess_launcher_spawn(
        launcher,
        &error,
        compiler,
        standard,
        "-Wall",
        "-Wextra",
        "-fno-color-diagnostics",
        "-x",
        input_language,
        "-",
        "-o",
        output_path,
        NULL
    );

    g_object_unref(launcher);

    if (state->build_process == NULL) {
        gchar *message = g_strdup_printf(
            "Could not start %s:\n%s\n\nCheck that Clang is installed and available on PATH.",
            compiler,
            error != NULL ? error->message : "Unknown process error"
        );
        set_output(state, message);
        gtk_label_set_text(GTK_LABEL(state->status_label), "Compiler unavailable");
        g_free(message);
        g_clear_error(&error);
        g_free(output_path);
        g_free(cache_dir);
        g_free(source);
        return;
    }

    gchar *start_message = g_strdup_printf(
        "Building current editor buffer with %s %s...\nOutput: %s\n",
        compiler,
        standard,
        output_path
    );
    set_output(state, start_message);
    gtk_label_set_text(GTK_LABEL(state->status_label), "Building...");
    gtk_widget_set_sensitive(state->build_button, FALSE);

    g_object_ref(state->window);
    g_subprocess_communicate_utf8_async(
        state->build_process,
        source,
        NULL,
        on_build_complete,
        state
    );

    g_free(start_message);
    g_free(output_path);
    g_free(cache_dir);
    g_free(source);
}

static GtkWidget *
make_section_label(const gchar *text)
{
    GtkWidget *label = gtk_label_new(text);
    gtk_label_set_xalign(GTK_LABEL(label), 0.0f);
    gtk_widget_add_css_class(label, "section-label");
    return label;
}

static GtkWidget *
make_pipeline_card(const gchar *name, const gchar *state_text)
{
    GtkWidget *box = gtk_box_new(GTK_ORIENTATION_VERTICAL, 4);
    gtk_widget_add_css_class(box, "pipeline-card");

    GtkWidget *name_label = gtk_label_new(name);
    gtk_label_set_xalign(GTK_LABEL(name_label), 0.0f);
    gtk_widget_add_css_class(name_label, "pipeline-name");

    GtkWidget *state_label = gtk_label_new(state_text);
    gtk_label_set_xalign(GTK_LABEL(state_label), 0.0f);
    gtk_widget_add_css_class(state_label, "pipeline-state");

    gtk_box_append(GTK_BOX(box), name_label);
    gtk_box_append(GTK_BOX(box), state_label);
    return box;
}

static GtkWidget *
build_sidebar(void)
{
    GtkWidget *sidebar = gtk_box_new(GTK_ORIENTATION_VERTICAL, 12);
    gtk_widget_set_size_request(sidebar, 190, -1);
    gtk_widget_add_css_class(sidebar, "sidebar");

    gtk_box_append(GTK_BOX(sidebar), make_section_label("WORKSPACE"));

    GtkWidget *project = gtk_label_new("C·FLOW Desktop");
    gtk_label_set_xalign(GTK_LABEL(project), 0.0f);
    gtk_widget_add_css_class(project, "file-entry");
    gtk_box_append(GTK_BOX(sidebar), project);

    gtk_box_append(GTK_BOX(sidebar), make_section_label("OPEN EDITOR"));

    GtkWidget *hint = gtk_label_new(
        "Open a .c or .cpp file to add it to your workspace."
    );
    gtk_label_set_xalign(GTK_LABEL(hint), 0.0f);
    gtk_label_set_wrap(GTK_LABEL(hint), TRUE);
    gtk_widget_add_css_class(hint, "muted");
    gtk_box_append(GTK_BOX(sidebar), hint);

    GtkWidget *spacer = gtk_box_new(GTK_ORIENTATION_VERTICAL, 0);
    gtk_widget_set_vexpand(spacer, TRUE);
    gtk_box_append(GTK_BOX(sidebar), spacer);

    GtkWidget *phase = gtk_label_new("PHASE 1  /  DESKTOP SHELL");
    gtk_label_set_xalign(GTK_LABEL(phase), 0.0f);
    gtk_widget_add_css_class(phase, "muted");
    gtk_box_append(GTK_BOX(sidebar), phase);

    return sidebar;
}

static GtkWidget *
build_inspector(void)
{
    GtkWidget *inspector = gtk_box_new(GTK_ORIENTATION_VERTICAL, 10);
    gtk_widget_set_size_request(inspector, 225, -1);
    gtk_widget_add_css_class(inspector, "inspector");

    gtk_box_append(GTK_BOX(inspector), make_section_label("COMPILER PIPELINE"));
    gtk_box_append(
        GTK_BOX(inspector),
        make_pipeline_card("01  Source", "Editor ready")
    );
    gtk_box_append(
        GTK_BOX(inspector),
        make_pipeline_card("02  AST", "Planned — Phase 3")
    );
    gtk_box_append(
        GTK_BOX(inspector),
        make_pipeline_card("03  Control Flow", "Planned — Phase 4")
    );
    gtk_box_append(
        GTK_BOX(inspector),
        make_pipeline_card("04  LLVM IR", "Planned — Phase 5")
    );
    gtk_box_append(
        GTK_BOX(inspector),
        make_pipeline_card("05  Execution", "Planned — Phase 6")
    );

    GtkWidget *note = gtk_label_new(
        "Pipeline stages will become interactive as the compiler adapters are added."
    );
    gtk_label_set_xalign(GTK_LABEL(note), 0.0f);
    gtk_label_set_wrap(GTK_LABEL(note), TRUE);
    gtk_widget_add_css_class(note, "muted");
    gtk_box_append(GTK_BOX(inspector), note);

    return inspector;
}

static GtkWidget *
build_editor(CflowWindowState *state)
{
    GtkWidget *column = gtk_box_new(GTK_ORIENTATION_VERTICAL, 0);

    GtkWidget *toolbar = gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 8);
    gtk_widget_set_hexpand(toolbar, TRUE);
    gtk_widget_add_css_class(toolbar, "editor-toolbar");

    state->file_label = gtk_label_new("Untitled.c");
    gtk_label_set_xalign(GTK_LABEL(state->file_label), 0.0f);
    gtk_label_set_ellipsize(
        GTK_LABEL(state->file_label),
        PANGO_ELLIPSIZE_MIDDLE
    );
    gtk_widget_set_hexpand(state->file_label, TRUE);
    gtk_widget_add_css_class(state->file_label, "status-text");

    const gchar *languages[] = { "C17", "C++20", NULL };
    state->language_dropdown = GTK_DROP_DOWN(
        gtk_drop_down_new_from_strings(languages)
    );
    gtk_drop_down_set_selected(state->language_dropdown, CFLOW_LANGUAGE_C);
    gtk_widget_set_tooltip_text(
        GTK_WIDGET(state->language_dropdown),
        "Select the language standard used by the Build action"
    );

    gtk_box_append(GTK_BOX(toolbar), state->file_label);
    gtk_box_append(GTK_BOX(toolbar), GTK_WIDGET(state->language_dropdown));

    state->source_buffer = gtk_source_buffer_new(NULL);
    gtk_source_buffer_set_highlight_syntax(state->source_buffer, TRUE);
    gtk_source_buffer_set_language(
        state->source_buffer,
        gtk_source_language_manager_get_language(
            gtk_source_language_manager_get_default(),
            "c"
        )
    );
    gtk_text_buffer_set_text(
        GTK_TEXT_BUFFER(state->source_buffer),
        STARTER_SOURCE,
        -1
    );
    gtk_text_buffer_set_modified(
        GTK_TEXT_BUFFER(state->source_buffer),
        FALSE
    );

    state->source_view = gtk_source_view_new_with_buffer(
        state->source_buffer
    );
    gtk_source_view_set_show_line_numbers(
        GTK_SOURCE_VIEW(state->source_view),
        TRUE
    );
    gtk_source_view_set_highlight_current_line(
        GTK_SOURCE_VIEW(state->source_view),
        TRUE
    );
    gtk_source_view_set_auto_indent(
        GTK_SOURCE_VIEW(state->source_view),
        TRUE
    );
    gtk_source_view_set_indent_width(
        GTK_SOURCE_VIEW(state->source_view),
        4
    );
    gtk_source_view_set_insert_spaces_instead_of_tabs(
        GTK_SOURCE_VIEW(state->source_view),
        TRUE
    );
    gtk_source_view_set_tab_width(
        GTK_SOURCE_VIEW(state->source_view),
        4
    );
    gtk_text_view_set_monospace(
        GTK_TEXT_VIEW(state->source_view),
        TRUE
    );
    gtk_widget_add_css_class(state->source_view, "cflow-editor");

    GtkWidget *editor_scroll = gtk_scrolled_window_new();
    gtk_scrolled_window_set_child(
        GTK_SCROLLED_WINDOW(editor_scroll),
        state->source_view
    );
    gtk_widget_set_hexpand(editor_scroll, TRUE);
    gtk_widget_set_vexpand(editor_scroll, TRUE);
    gtk_widget_add_css_class(editor_scroll, "editor-shell");

    gtk_box_append(GTK_BOX(column), toolbar);
    gtk_box_append(GTK_BOX(column), editor_scroll);

    g_signal_connect(
        state->language_dropdown,
        "notify::selected",
        G_CALLBACK(on_language_changed),
        state
    );
    g_signal_connect(
        state->source_buffer,
        "changed",
        G_CALLBACK(on_buffer_changed),
        state
    );

    return column;
}

static GtkWidget *
build_output_panel(CflowWindowState *state)
{
    GtkWidget *panel = gtk_box_new(GTK_ORIENTATION_VERTICAL, 0);
    gtk_widget_set_size_request(panel, -1, 145);
    gtk_widget_add_css_class(panel, "console-panel");

    GtkWidget *toolbar = gtk_box_new(GTK_ORIENTATION_HORIZONTAL, 8);
    gtk_widget_set_margin_start(toolbar, 12);
    gtk_widget_set_margin_end(toolbar, 12);
    gtk_widget_set_margin_top(toolbar, 7);
    gtk_widget_set_margin_bottom(toolbar, 7);

    GtkWidget *title = make_section_label("BUILD OUTPUT");
    gtk_widget_set_hexpand(title, TRUE);

    state->status_label = gtk_label_new("Ready");
    gtk_widget_add_css_class(state->status_label, "status-text");

    gtk_box_append(GTK_BOX(toolbar), title);
    gtk_box_append(GTK_BOX(toolbar), state->status_label);

    state->output_view = gtk_text_view_new();
    gtk_text_view_set_editable(GTK_TEXT_VIEW(state->output_view), FALSE);
    gtk_text_view_set_cursor_visible(GTK_TEXT_VIEW(state->output_view), FALSE);
    gtk_text_view_set_monospace(GTK_TEXT_VIEW(state->output_view), TRUE);
    gtk_text_view_set_wrap_mode(
        GTK_TEXT_VIEW(state->output_view),
        GTK_WRAP_WORD_CHAR
    );
    gtk_widget_add_css_class(state->output_view, "console-view");

    GtkWidget *scroll = gtk_scrolled_window_new();
    gtk_scrolled_window_set_child(
        GTK_SCROLLED_WINDOW(scroll),
        state->output_view
    );
    gtk_widget_set_vexpand(scroll, TRUE);

    gtk_box_append(GTK_BOX(panel), toolbar);
    gtk_box_append(GTK_BOX(panel), scroll);

    set_output(
        state,
        "Ready. Edit the sample or open a C/C++ source file, then select Build."
    );

    return panel;
}

GtkWidget *
cflow_app_window_new(GtkApplication *application)
{
    apply_css();

    CflowWindowState *state = g_new0(CflowWindowState, 1);

    state->window = gtk_application_window_new(application);
    g_object_set_data_full(
        G_OBJECT(state->window),
        "cflow-window-state",
        state,
        free_window_state
    );
    gtk_window_set_title(GTK_WINDOW(state->window), "C·FLOW Desktop");
    gtk_window_set_default_size(GTK_WINDOW(state->window), 1360, 860);
    gtk_widget_add_css_class(state->window, "cflow-window");

    GtkWidget *header = gtk_header_bar_new();
    gtk_header_bar_set_show_title_buttons(GTK_HEADER_BAR(header), TRUE);

    GtkWidget *title_box = gtk_box_new(GTK_ORIENTATION_VERTICAL, 0);
    GtkWidget *title = gtk_label_new("C·FLOW");
    GtkWidget *subtitle = gtk_label_new("DESKTOP COMPILER WORKSPACE");
    gtk_widget_add_css_class(title, "app-title");
    gtk_widget_add_css_class(subtitle, "app-subtitle");
    gtk_box_append(GTK_BOX(title_box), title);
    gtk_box_append(GTK_BOX(title_box), subtitle);
    gtk_header_bar_set_title_widget(GTK_HEADER_BAR(header), title_box);

    GtkWidget *open_button = gtk_button_new_with_label("Open");
    GtkWidget *save_button = gtk_button_new_with_label("Save");
    GtkWidget *save_as_button = gtk_button_new_with_label("Save As");
    state->build_button = gtk_button_new_with_label("Build");

    gtk_widget_add_css_class(open_button, "toolbar-button");
    gtk_widget_add_css_class(save_button, "toolbar-button");
    gtk_widget_add_css_class(save_as_button, "toolbar-button");
    gtk_widget_add_css_class(state->build_button, "build-button");

    gtk_header_bar_pack_start(GTK_HEADER_BAR(header), open_button);
    gtk_header_bar_pack_start(GTK_HEADER_BAR(header), save_button);
    gtk_header_bar_pack_start(GTK_HEADER_BAR(header), save_as_button);
    gtk_header_bar_pack_end(GTK_HEADER_BAR(header), state->build_button);

    g_signal_connect(open_button, "clicked", G_CALLBACK(on_open_clicked), state);
    g_signal_connect(save_button, "clicked", G_CALLBACK(on_save_clicked), state);
    g_signal_connect(save_as_button, "clicked", G_CALLBACK(on_save_as_clicked), state);
    g_signal_connect(
        state->build_button,
        "clicked",
        G_CALLBACK(on_build_clicked),
        state
    );

    gtk_window_set_titlebar(GTK_WINDOW(state->window), header);

    GtkWidget *editor = build_editor(state);
    GtkWidget *inspector = build_inspector();
    GtkWidget *sidebar = build_sidebar();
    GtkWidget *output = build_output_panel(state);

    GtkWidget *editor_inspector = gtk_paned_new(GTK_ORIENTATION_HORIZONTAL);
    gtk_paned_set_start_child(GTK_PANED(editor_inspector), editor);
    gtk_paned_set_end_child(GTK_PANED(editor_inspector), inspector);
    gtk_paned_set_resize_start_child(GTK_PANED(editor_inspector), TRUE);
    gtk_paned_set_resize_end_child(GTK_PANED(editor_inspector), FALSE);
    gtk_paned_set_position(GTK_PANED(editor_inspector), 820);

    GtkWidget *workspace = gtk_paned_new(GTK_ORIENTATION_HORIZONTAL);
    gtk_paned_set_start_child(GTK_PANED(workspace), sidebar);
    gtk_paned_set_end_child(GTK_PANED(workspace), editor_inspector);
    gtk_paned_set_resize_start_child(GTK_PANED(workspace), FALSE);
    gtk_paned_set_resize_end_child(GTK_PANED(workspace), TRUE);
    gtk_paned_set_position(GTK_PANED(workspace), 190);

    GtkWidget *content = gtk_paned_new(GTK_ORIENTATION_VERTICAL);
    gtk_paned_set_start_child(GTK_PANED(content), workspace);
    gtk_paned_set_end_child(GTK_PANED(content), output);
    gtk_paned_set_resize_start_child(GTK_PANED(content), TRUE);
    gtk_paned_set_resize_end_child(GTK_PANED(content), FALSE);
    gtk_paned_set_position(GTK_PANED(content), 610);

    gtk_window_set_child(GTK_WINDOW(state->window), content);

    return state->window;
}
