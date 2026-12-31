# CLAUDE.md

Accord.NET: machine learning, statistics, math, imaging, audio and video libraries for .NET (C#).
The upstream project is archived; this is a fork. The base branch is `development`.

## Layout

- `Sources/Accord.*`: the libraries. Main dependency chain: `Core` → `Math.Core` → `Math` → `Statistics` → `MachineLearning`.
- `Sources/Extras/`: non-LGPL code (GPL / noncommercial). Never move or copy code from here into the main libraries.
- `Unit Tests/Accord.Tests.*`: NUnit 3 tests, one project per library.
- `Samples/`, `Tools/`, `Setup/`: sample apps, dev tools, packaging scripts (mostly Windows only).
- `Externals/`: checked-in third-party binaries. Do not edit.

### Several project files per library

| File | Used for |
|---|---|
| `X.csproj` | Classic .NET Framework / Mono builds (`Sources/Accord.NET.sln`), Windows |
| `X (NETStandard).csproj` | SDK-style, `netstandard2.0` / `netstandard1.4` / `net47`. **Use this one on Linux** |
| `X (VS Code).csproj` | Only for Core, Math.Core, Math and Statistics |

The SDK-style project includes `*.cs` automatically. The classic one lists every file, so when adding,
renaming or deleting a source file, also update `<Compile Include>` in `X.csproj` (and in `X (VS Code).csproj` if it exists).

## Build and test on Linux (.NET SDK 8)

Run from the repository root. Set `N` to the library: `Core`, `IO`, `Math`, `Statistics`, `MachineLearning`, `Text`, `Audio`.

```bash
export DOTNET_ROLL_FORWARD=Major   # tests target netcoreapp2.0; run them on the installed runtime
N=Core
dotnet test "Unit Tests/Accord.Tests.$N/Accord.Tests.$N (NETStandard).csproj" -f netcoreapp2.0 \
  "-p:SolutionDir=$PWD/Sources/" \
  -p:TreatWarningsAsErrors=false \
  '-p:DefaultItemExcludes="Properties.VSCode/**;bin/**;obj/**"' \
  --filter "TestCategory!=Office&TestCategory!=Random&TestCategory!=Slow"
```

Why the properties are needed:
- `SolutionDir` (with trailing slash): the projects import `.targets` files through it.
- `TreatWarningsAsErrors=false`: newer SDKs report warnings (CS8500, NuGet audit) that the projects turn into errors.
- `DefaultItemExcludes`: otherwise `Properties.VSCode/` is compiled too and `Resources` is defined twice.

Narrow a run with `--filter "FullyQualifiedName~ClassName"`. Statistics and MachineLearning take minutes, so filter while iterating.
Do not run several builds at once: they share the `obj/` directories. To run suites in parallel, build first, then use `--no-build`.

### Baseline: failures that exist without any change

Measured with SDK 8 on Ubuntu 24.04, with the filter above. Compare against this before blaming a change.

| Suite | Failed / total | Main cause |
|---|---|---|
| Core | 0 / 86 | |
| IO | 0 / 58 | |
| Math | 2 / 1140 | See the note on Math below |
| Statistics | 11 / 1522 | Mostly `double.ToString()` output, which changed in .NET Core 3.0 |
| MachineLearning | 10 / 401 | Dataset downloads blocked by the network; number and exception text formatting |
| Audio | 7 / 29 | Mostly dataset downloads blocked by the network |
| Text | 18 / 35 | Tests split CRLF data files on `Environment.NewLine`, so they fail on Linux |

- **Math** tests do not compile as they are: `SetCultureAttribute` is missing from NUnit 3.7.0 on .NET Core.
  The figures above were measured with NUnit 3.13.3 substituted outside the repository.
- **Imaging** and **Vision** tests do not build on Linux: `Resources.Standard.resx` refers to files with the wrong path case.
- `net47`, WinForms/WPF controls, DirectShow, DirectSound, Kinect, VFW and Ximea need Windows. Say so instead of claiming they were verified.

## Code conventions

- **Stick to C# 4.0** (see `CONTRIBUTING.md`): no `nameof`, expression-bodied members, `?.`, string interpolation,
  `async`/`await` or value tuples, unless guarded by conditional compilation.
- Older targets are handled with `#if` (`NET35`, `NET40`, `NETSTANDARD`, `NETSTANDARD1_4`, `NO_*`). Replacements for missing
  framework types are in `Sources/Accord.Core/Compatibility` (namespace `Accord.Compat`).
- Use Visual Studio default formatting, and keep the LGPL header at the top of source files.
- Document public API with XML comments.
- Line endings are mixed (many files are CRLF, some with a BOM) and git does not normalize them. Preserve each file's existing
  endings, otherwise the diff covers the whole file.
- Some code in `Accord.Math` and `Accord.Math.Core` is generated from T4 templates (`*.tt`). If a `.cs` file has a matching
  template, change the template and its generated output together.
