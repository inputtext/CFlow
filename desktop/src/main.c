#include <gtk/gtk.h>
#include <gtksourceview/gtksource.h>

#include "app_window.h"

static void
on_activate(GtkApplication *application, gpointer user_data)
{
    (void)user_data;

    static gboolean source_initialized = FALSE;
    if (!source_initialized) {
        gtk_source_init();
        source_initialized = TRUE;
    }

    GtkWidget *window = cflow_app_window_new(application);
    gtk_window_present(GTK_WINDOW(window));
}

int
main(int argc, char **argv)
{
    GtkApplication *application = gtk_application_new(
        "dev.cflow.desktop",
        G_APPLICATION_DEFAULT_FLAGS
    );

    g_signal_connect(application, "activate", G_CALLBACK(on_activate), NULL);

    int status = g_application_run(
        G_APPLICATION(application),
        argc,
        argv
    );

    g_object_unref(application);
    return status;
}
