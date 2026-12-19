cmake_minimum_required(VERSION 3.24)

project(cflow_desktop
    VERSION 0.1.0
    DESCRIPTION "Native GTK4 desktop compiler visualizer for C and C++"
    LANGUAGES C
)

set(CMAKE_C_STANDARD 17)
set(CMAKE_C_STANDARD_REQUIRED ON)
set(CMAKE_C_EXTENSIONS OFF)

find_package(PkgConfig REQUIRED)
pkg_check_modules(GTK4 REQUIRED IMPORTED_TARGET gtk4)
pkg_check_modules(GTKSOURCEVIEW5 REQUIRED IMPORTED_TARGET gtksourceview-5)

add_executable(cflow-desktop
    src/main.c
    src/app_window.c
)

target_include_directories(cflow-desktop PRIVATE src)

target_link_libraries(cflow-desktop PRIVATE
    PkgConfig::GTK4
    PkgConfig::GTKSOURCEVIEW5
)

target_compile_options(cflow-desktop PRIVATE
    -Wall
    -Wextra
    -Wpedantic
)

set_target_properties(cflow-desktop PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY bin
)

install(TARGETS cflow-desktop RUNTIME DESTINATION bin)
