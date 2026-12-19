import { defineConfig } from "rollup";
import sourcemaps from "rollup-plugin-sourcemaps2";
import path from "path";

const CWD = process.cwd();

/**
 * Creates a sourcemapPathTransform function that prepends a prefix
 * to a project-relative path.
 * @param {string} prefix - The prefix to add (e.g., "game:///" or "worker:///")
 */
const createSourcePathTransformer = (prefix) => {
    return (relativePath, sourcemapPath) => {
        // Resolve the absolute path to the original source file
        const absPath = path.resolve(path.dirname(sourcemapPath), relativePath);

        // Get the path relative to your project root (CWD)
        const projectRelPath = path.relative(CWD, absPath);

        // Prepend prefix and normalize separators
        return `${prefix}${projectRelPath.replace(/\\/g, "/")}`;
    };
};

export default [
    {
        input: "build/src/main.js",
        plugins: [sourcemaps()],
        output: {
            sourcemap: true,
            file: "public/dist/bundle.js",
            format: "esm",
            // Use the factory function
            sourcemapPathTransform: createSourcePathTransformer("game:///"),
        },
    },
    {
        // Served from the root so its scope covers the whole site.
        input: "build/serviceworker/serviceWorker.js",
        plugins: [sourcemaps()],
        output: {
            sourcemap: true,
            file: "public/sw.js",
            format: "iife",
            sourcemapPathTransform: createSourcePathTransformer("sw:///"),
        },
    },
    {
        input: "build/src/devtools/characterbuilder/main.js",
        plugins: [sourcemaps()],
        output: {
            sourcemap: true,
            file: "public/dist/characterbuilder.js",
            format: "esm",
        },
    },
    {
        input: "build/src/devtools/citypreview/main.js",
        plugins: [sourcemaps()],
        output: {
            sourcemap: true,
            file: "public/dist/citypreview.js",
            format: "esm",
        },
    },
    {
        input: "build/src/devtools/mountainpreview/main.js",
        plugins: [sourcemaps()],
        output: {
            sourcemap: true,
            file: "public/dist/mountainpreview.js",
            format: "esm",
        },
    },
];
