import {
  __commonJS,
  __exportCjs,
  __require,
  parseConfig,
  $parse
} from "../../chunks/phase-delegates-7fjxx2cx.js";

// .specify/scripts/ts/node_modules/commander/lib/error.js
var require_error = __commonJS(function(exports) {
  class CommanderError extends Error {
    constructor(exitCode, code, message) {
      super(message);
      Error.captureStackTrace(this, this.constructor);
      this.name = this.constructor.name;
      this.code = code;
      this.exitCode = exitCode;
      this.nestedError = undefined;
    }
  }

  class InvalidArgumentError extends CommanderError {
    constructor(message) {
      super(1, "commander.invalidArgument", message);
      Error.captureStackTrace(this, this.constructor);
      this.name = this.constructor.name;
    }
  }
  exports.CommanderError = CommanderError;
  exports.InvalidArgumentError = InvalidArgumentError;
});

// .specify/scripts/ts/node_modules/commander/lib/argument.js
var require_argument = __commonJS(function(exports) {
  var { InvalidArgumentError } = require_error();

  class Argument {
    constructor(name, description) {
      this.description = description || "";
      this.variadic = false;
      this.parseArg = undefined;
      this.defaultValue = undefined;
      this.defaultValueDescription = undefined;
      this.argChoices = undefined;
      switch (name[0]) {
        case "<":
          this.required = true;
          this._name = name.slice(1, -1);
          break;
        case "[":
          this.required = false;
          this._name = name.slice(1, -1);
          break;
        default:
          this.required = true;
          this._name = name;
          break;
      }
      if (this._name.length > 3 && this._name.slice(-3) === "...") {
        this.variadic = true;
        this._name = this._name.slice(0, -3);
      }
    }
    name() {
      return this._name;
    }
    _concatValue(value, previous) {
      if (previous === this.defaultValue || !Array.isArray(previous)) {
        return [value];
      }
      return previous.concat(value);
    }
    default(value, description) {
      this.defaultValue = value;
      this.defaultValueDescription = description;
      return this;
    }
    argParser(fn) {
      this.parseArg = fn;
      return this;
    }
    choices(values) {
      this.argChoices = values.slice();
      this.parseArg = (arg, previous) => {
        if (!this.argChoices.includes(arg)) {
          throw new InvalidArgumentError(`Allowed choices are ${this.argChoices.join(", ")}.`);
        }
        if (this.variadic) {
          return this._concatValue(arg, previous);
        }
        return arg;
      };
      return this;
    }
    argRequired() {
      this.required = true;
      return this;
    }
    argOptional() {
      this.required = false;
      return this;
    }
  }
  function humanReadableArgName(arg) {
    const nameOutput = arg.name() + (arg.variadic === true ? "..." : "");
    return arg.required ? "<" + nameOutput + ">" : "[" + nameOutput + "]";
  }
  exports.Argument = Argument;
  exports.humanReadableArgName = humanReadableArgName;
});

// .specify/scripts/ts/node_modules/commander/lib/help.js
var require_help = __commonJS(function(exports) {
  var { humanReadableArgName } = require_argument();

  class Help {
    constructor() {
      this.helpWidth = undefined;
      this.minWidthToWrap = 40;
      this.sortSubcommands = false;
      this.sortOptions = false;
      this.showGlobalOptions = false;
    }
    prepareContext(contextOptions) {
      this.helpWidth = this.helpWidth ?? contextOptions.helpWidth ?? 80;
    }
    visibleCommands(cmd) {
      const visibleCommands = cmd.commands.filter((cmd) => !cmd._hidden);
      const helpCommand = cmd._getHelpCommand();
      if (helpCommand && !helpCommand._hidden) {
        visibleCommands.push(helpCommand);
      }
      if (this.sortSubcommands) {
        visibleCommands.sort((a, b) => {
          return a.name().localeCompare(b.name());
        });
      }
      return visibleCommands;
    }
    compareOptions(a, b) {
      const getSortKey = (option) => {
        return option.short ? option.short.replace(/^-/, "") : option.long.replace(/^--/, "");
      };
      return getSortKey(a).localeCompare(getSortKey(b));
    }
    visibleOptions(cmd) {
      const visibleOptions = cmd.options.filter((option) => !option.hidden);
      const helpOption = cmd._getHelpOption();
      if (helpOption && !helpOption.hidden) {
        const removeShort = helpOption.short && cmd._findOption(helpOption.short);
        const removeLong = helpOption.long && cmd._findOption(helpOption.long);
        if (!removeShort && !removeLong) {
          visibleOptions.push(helpOption);
        } else if (helpOption.long && !removeLong) {
          visibleOptions.push(cmd.createOption(helpOption.long, helpOption.description));
        } else if (helpOption.short && !removeShort) {
          visibleOptions.push(cmd.createOption(helpOption.short, helpOption.description));
        }
      }
      if (this.sortOptions) {
        visibleOptions.sort(this.compareOptions);
      }
      return visibleOptions;
    }
    visibleGlobalOptions(cmd) {
      if (!this.showGlobalOptions)
        return [];
      const globalOptions = [];
      for (let ancestorCmd = cmd.parent;ancestorCmd; ancestorCmd = ancestorCmd.parent) {
        const visibleOptions = ancestorCmd.options.filter((option) => !option.hidden);
        globalOptions.push(...visibleOptions);
      }
      if (this.sortOptions) {
        globalOptions.sort(this.compareOptions);
      }
      return globalOptions;
    }
    visibleArguments(cmd) {
      if (cmd._argsDescription) {
        cmd.registeredArguments.forEach((argument) => {
          argument.description = argument.description || cmd._argsDescription[argument.name()] || "";
        });
      }
      if (cmd.registeredArguments.find((argument) => argument.description)) {
        return cmd.registeredArguments;
      }
      return [];
    }
    subcommandTerm(cmd) {
      const args = cmd.registeredArguments.map((arg) => humanReadableArgName(arg)).join(" ");
      return cmd._name + (cmd._aliases[0] ? "|" + cmd._aliases[0] : "") + (cmd.options.length ? " [options]" : "") + (args ? " " + args : "");
    }
    optionTerm(option) {
      return option.flags;
    }
    argumentTerm(argument) {
      return argument.name();
    }
    longestSubcommandTermLength(cmd, helper) {
      return helper.visibleCommands(cmd).reduce((max, command) => {
        return Math.max(max, this.displayWidth(helper.styleSubcommandTerm(helper.subcommandTerm(command))));
      }, 0);
    }
    longestOptionTermLength(cmd, helper) {
      return helper.visibleOptions(cmd).reduce((max, option) => {
        return Math.max(max, this.displayWidth(helper.styleOptionTerm(helper.optionTerm(option))));
      }, 0);
    }
    longestGlobalOptionTermLength(cmd, helper) {
      return helper.visibleGlobalOptions(cmd).reduce((max, option) => {
        return Math.max(max, this.displayWidth(helper.styleOptionTerm(helper.optionTerm(option))));
      }, 0);
    }
    longestArgumentTermLength(cmd, helper) {
      return helper.visibleArguments(cmd).reduce((max, argument) => {
        return Math.max(max, this.displayWidth(helper.styleArgumentTerm(helper.argumentTerm(argument))));
      }, 0);
    }
    commandUsage(cmd) {
      let cmdName = cmd._name;
      if (cmd._aliases[0]) {
        cmdName = cmdName + "|" + cmd._aliases[0];
      }
      let ancestorCmdNames = "";
      for (let ancestorCmd = cmd.parent;ancestorCmd; ancestorCmd = ancestorCmd.parent) {
        ancestorCmdNames = ancestorCmd.name() + " " + ancestorCmdNames;
      }
      return ancestorCmdNames + cmdName + " " + cmd.usage();
    }
    commandDescription(cmd) {
      return cmd.description();
    }
    subcommandDescription(cmd) {
      return cmd.summary() || cmd.description();
    }
    optionDescription(option) {
      const extraInfo = [];
      if (option.argChoices) {
        extraInfo.push(`choices: ${option.argChoices.map((choice) => JSON.stringify(choice)).join(", ")}`);
      }
      if (option.defaultValue !== undefined) {
        const showDefault = option.required || option.optional || option.isBoolean() && typeof option.defaultValue === "boolean";
        if (showDefault) {
          extraInfo.push(`default: ${option.defaultValueDescription || JSON.stringify(option.defaultValue)}`);
        }
      }
      if (option.presetArg !== undefined && option.optional) {
        extraInfo.push(`preset: ${JSON.stringify(option.presetArg)}`);
      }
      if (option.envVar !== undefined) {
        extraInfo.push(`env: ${option.envVar}`);
      }
      if (extraInfo.length > 0) {
        return `${option.description} (${extraInfo.join(", ")})`;
      }
      return option.description;
    }
    argumentDescription(argument) {
      const extraInfo = [];
      if (argument.argChoices) {
        extraInfo.push(`choices: ${argument.argChoices.map((choice) => JSON.stringify(choice)).join(", ")}`);
      }
      if (argument.defaultValue !== undefined) {
        extraInfo.push(`default: ${argument.defaultValueDescription || JSON.stringify(argument.defaultValue)}`);
      }
      if (extraInfo.length > 0) {
        const extraDescription = `(${extraInfo.join(", ")})`;
        if (argument.description) {
          return `${argument.description} ${extraDescription}`;
        }
        return extraDescription;
      }
      return argument.description;
    }
    formatHelp(cmd, helper) {
      const termWidth = helper.padWidth(cmd, helper);
      const helpWidth = helper.helpWidth ?? 80;
      function callFormatItem(term, description) {
        return helper.formatItem(term, termWidth, description, helper);
      }
      let output = [
        `${helper.styleTitle("Usage:")} ${helper.styleUsage(helper.commandUsage(cmd))}`,
        ""
      ];
      const commandDescription = helper.commandDescription(cmd);
      if (commandDescription.length > 0) {
        output = output.concat([
          helper.boxWrap(helper.styleCommandDescription(commandDescription), helpWidth),
          ""
        ]);
      }
      const argumentList = helper.visibleArguments(cmd).map((argument) => {
        return callFormatItem(helper.styleArgumentTerm(helper.argumentTerm(argument)), helper.styleArgumentDescription(helper.argumentDescription(argument)));
      });
      if (argumentList.length > 0) {
        output = output.concat([
          helper.styleTitle("Arguments:"),
          ...argumentList,
          ""
        ]);
      }
      const optionList = helper.visibleOptions(cmd).map((option) => {
        return callFormatItem(helper.styleOptionTerm(helper.optionTerm(option)), helper.styleOptionDescription(helper.optionDescription(option)));
      });
      if (optionList.length > 0) {
        output = output.concat([
          helper.styleTitle("Options:"),
          ...optionList,
          ""
        ]);
      }
      if (helper.showGlobalOptions) {
        const globalOptionList = helper.visibleGlobalOptions(cmd).map((option) => {
          return callFormatItem(helper.styleOptionTerm(helper.optionTerm(option)), helper.styleOptionDescription(helper.optionDescription(option)));
        });
        if (globalOptionList.length > 0) {
          output = output.concat([
            helper.styleTitle("Global Options:"),
            ...globalOptionList,
            ""
          ]);
        }
      }
      const commandList = helper.visibleCommands(cmd).map((cmd) => {
        return callFormatItem(helper.styleSubcommandTerm(helper.subcommandTerm(cmd)), helper.styleSubcommandDescription(helper.subcommandDescription(cmd)));
      });
      if (commandList.length > 0) {
        output = output.concat([
          helper.styleTitle("Commands:"),
          ...commandList,
          ""
        ]);
      }
      return output.join(`
`);
    }
    displayWidth(str) {
      return stripColor(str).length;
    }
    styleTitle(str) {
      return str;
    }
    styleUsage(str) {
      return str.split(" ").map((word) => {
        if (word === "[options]")
          return this.styleOptionText(word);
        if (word === "[command]")
          return this.styleSubcommandText(word);
        if (word[0] === "[" || word[0] === "<")
          return this.styleArgumentText(word);
        return this.styleCommandText(word);
      }).join(" ");
    }
    styleCommandDescription(str) {
      return this.styleDescriptionText(str);
    }
    styleOptionDescription(str) {
      return this.styleDescriptionText(str);
    }
    styleSubcommandDescription(str) {
      return this.styleDescriptionText(str);
    }
    styleArgumentDescription(str) {
      return this.styleDescriptionText(str);
    }
    styleDescriptionText(str) {
      return str;
    }
    styleOptionTerm(str) {
      return this.styleOptionText(str);
    }
    styleSubcommandTerm(str) {
      return str.split(" ").map((word) => {
        if (word === "[options]")
          return this.styleOptionText(word);
        if (word[0] === "[" || word[0] === "<")
          return this.styleArgumentText(word);
        return this.styleSubcommandText(word);
      }).join(" ");
    }
    styleArgumentTerm(str) {
      return this.styleArgumentText(str);
    }
    styleOptionText(str) {
      return str;
    }
    styleArgumentText(str) {
      return str;
    }
    styleSubcommandText(str) {
      return str;
    }
    styleCommandText(str) {
      return str;
    }
    padWidth(cmd, helper) {
      return Math.max(helper.longestOptionTermLength(cmd, helper), helper.longestGlobalOptionTermLength(cmd, helper), helper.longestSubcommandTermLength(cmd, helper), helper.longestArgumentTermLength(cmd, helper));
    }
    preformatted(str) {
      return /\n[^\S\r\n]/.test(str);
    }
    formatItem(term, termWidth, description, helper) {
      const itemIndent = 2;
      const itemIndentStr = " ".repeat(itemIndent);
      if (!description)
        return itemIndentStr + term;
      const paddedTerm = term.padEnd(termWidth + term.length - helper.displayWidth(term));
      const spacerWidth = 2;
      const helpWidth = this.helpWidth ?? 80;
      const remainingWidth = helpWidth - termWidth - spacerWidth - itemIndent;
      let formattedDescription;
      if (remainingWidth < this.minWidthToWrap || helper.preformatted(description)) {
        formattedDescription = description;
      } else {
        const wrappedDescription = helper.boxWrap(description, remainingWidth);
        formattedDescription = wrappedDescription.replace(/\n/g, `
` + " ".repeat(termWidth + spacerWidth));
      }
      return itemIndentStr + paddedTerm + " ".repeat(spacerWidth) + formattedDescription.replace(/\n/g, `
${itemIndentStr}`);
    }
    boxWrap(str, width) {
      if (width < this.minWidthToWrap)
        return str;
      const rawLines = str.split(/\r\n|\n/);
      const chunkPattern = /[\s]*[^\s]+/g;
      const wrappedLines = [];
      rawLines.forEach((line) => {
        const chunks = line.match(chunkPattern);
        if (chunks === null) {
          wrappedLines.push("");
          return;
        }
        let sumChunks = [chunks.shift()];
        let sumWidth = this.displayWidth(sumChunks[0]);
        chunks.forEach((chunk) => {
          const visibleWidth = this.displayWidth(chunk);
          if (sumWidth + visibleWidth <= width) {
            sumChunks.push(chunk);
            sumWidth += visibleWidth;
            return;
          }
          wrappedLines.push(sumChunks.join(""));
          const nextChunk = chunk.trimStart();
          sumChunks = [nextChunk];
          sumWidth = this.displayWidth(nextChunk);
        });
        wrappedLines.push(sumChunks.join(""));
      });
      return wrappedLines.join(`
`);
    }
  }
  function stripColor(str) {
    const sgrPattern = /\x1b\[\d*(;\d*)*m/g;
    return str.replace(sgrPattern, "");
  }
  exports.Help = Help;
  exports.stripColor = stripColor;
});

// .specify/scripts/ts/node_modules/commander/lib/option.js
var require_option = __commonJS(function(exports) {
  var { InvalidArgumentError } = require_error();

  class Option {
    constructor(flags, description) {
      this.flags = flags;
      this.description = description || "";
      this.required = flags.includes("<");
      this.optional = flags.includes("[");
      this.variadic = /\w\.\.\.[>\]]$/.test(flags);
      this.mandatory = false;
      const optionFlags = splitOptionFlags(flags);
      this.short = optionFlags.shortFlag;
      this.long = optionFlags.longFlag;
      this.negate = false;
      if (this.long) {
        this.negate = this.long.startsWith("--no-");
      }
      this.defaultValue = undefined;
      this.defaultValueDescription = undefined;
      this.presetArg = undefined;
      this.envVar = undefined;
      this.parseArg = undefined;
      this.hidden = false;
      this.argChoices = undefined;
      this.conflictsWith = [];
      this.implied = undefined;
    }
    default(value, description) {
      this.defaultValue = value;
      this.defaultValueDescription = description;
      return this;
    }
    preset(arg) {
      this.presetArg = arg;
      return this;
    }
    conflicts(names) {
      this.conflictsWith = this.conflictsWith.concat(names);
      return this;
    }
    implies(impliedOptionValues) {
      let newImplied = impliedOptionValues;
      if (typeof impliedOptionValues === "string") {
        newImplied = { [impliedOptionValues]: true };
      }
      this.implied = Object.assign(this.implied || {}, newImplied);
      return this;
    }
    env(name) {
      this.envVar = name;
      return this;
    }
    argParser(fn) {
      this.parseArg = fn;
      return this;
    }
    makeOptionMandatory(mandatory = true) {
      this.mandatory = !!mandatory;
      return this;
    }
    hideHelp(hide = true) {
      this.hidden = !!hide;
      return this;
    }
    _concatValue(value, previous) {
      if (previous === this.defaultValue || !Array.isArray(previous)) {
        return [value];
      }
      return previous.concat(value);
    }
    choices(values) {
      this.argChoices = values.slice();
      this.parseArg = (arg, previous) => {
        if (!this.argChoices.includes(arg)) {
          throw new InvalidArgumentError(`Allowed choices are ${this.argChoices.join(", ")}.`);
        }
        if (this.variadic) {
          return this._concatValue(arg, previous);
        }
        return arg;
      };
      return this;
    }
    name() {
      if (this.long) {
        return this.long.replace(/^--/, "");
      }
      return this.short.replace(/^-/, "");
    }
    attributeName() {
      if (this.negate) {
        return camelcase(this.name().replace(/^no-/, ""));
      }
      return camelcase(this.name());
    }
    is(arg) {
      return this.short === arg || this.long === arg;
    }
    isBoolean() {
      return !this.required && !this.optional && !this.negate;
    }
  }

  class DualOptions {
    constructor(options) {
      this.positiveOptions = new Map;
      this.negativeOptions = new Map;
      this.dualOptions = new Set;
      options.forEach((option) => {
        if (option.negate) {
          this.negativeOptions.set(option.attributeName(), option);
        } else {
          this.positiveOptions.set(option.attributeName(), option);
        }
      });
      this.negativeOptions.forEach((value, key) => {
        if (this.positiveOptions.has(key)) {
          this.dualOptions.add(key);
        }
      });
    }
    valueFromOption(value, option) {
      const optionKey = option.attributeName();
      if (!this.dualOptions.has(optionKey))
        return true;
      const preset = this.negativeOptions.get(optionKey).presetArg;
      const negativeValue = preset !== undefined ? preset : false;
      return option.negate === (negativeValue === value);
    }
  }
  function camelcase(str) {
    return str.split("-").reduce((str, word) => {
      return str + word[0].toUpperCase() + word.slice(1);
    });
  }
  function splitOptionFlags(flags) {
    let shortFlag;
    let longFlag;
    const shortFlagExp = /^-[^-]$/;
    const longFlagExp = /^--[^-]/;
    const flagParts = flags.split(/[ |,]+/).concat("guard");
    if (shortFlagExp.test(flagParts[0]))
      shortFlag = flagParts.shift();
    if (longFlagExp.test(flagParts[0]))
      longFlag = flagParts.shift();
    if (!shortFlag && shortFlagExp.test(flagParts[0]))
      shortFlag = flagParts.shift();
    if (!shortFlag && longFlagExp.test(flagParts[0])) {
      shortFlag = longFlag;
      longFlag = flagParts.shift();
    }
    if (flagParts[0].startsWith("-")) {
      const unsupportedFlag = flagParts[0];
      const baseError = `option creation failed due to '${unsupportedFlag}' in option flags '${flags}'`;
      if (/^-[^-][^-]/.test(unsupportedFlag))
        throw new Error(`${baseError}
- a short flag is a single dash and a single character
  - either use a single dash and a single character (for a short flag)
  - or use a double dash for a long option (and can have two, like '--ws, --workspace')`);
      if (shortFlagExp.test(unsupportedFlag))
        throw new Error(`${baseError}
- too many short flags`);
      if (longFlagExp.test(unsupportedFlag))
        throw new Error(`${baseError}
- too many long flags`);
      throw new Error(`${baseError}
- unrecognised flag format`);
    }
    if (shortFlag === undefined && longFlag === undefined)
      throw new Error(`option creation failed due to no flags found in '${flags}'.`);
    return { shortFlag, longFlag };
  }
  exports.Option = Option;
  exports.DualOptions = DualOptions;
});

// .specify/scripts/ts/node_modules/commander/lib/suggestSimilar.js
var require_suggestSimilar = __commonJS(function(exports) {
  var maxDistance = 3;
  function editDistance(a, b) {
    if (Math.abs(a.length - b.length) > maxDistance)
      return Math.max(a.length, b.length);
    const d = [];
    for (let i = 0;i <= a.length; i++) {
      d[i] = [i];
    }
    for (let j = 0;j <= b.length; j++) {
      d[0][j] = j;
    }
    for (let j = 1;j <= b.length; j++) {
      for (let i = 1;i <= a.length; i++) {
        let cost = 1;
        if (a[i - 1] === b[j - 1]) {
          cost = 0;
        } else {
          cost = 1;
        }
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[a.length][b.length];
  }
  function suggestSimilar(word, candidates) {
    if (!candidates || candidates.length === 0)
      return "";
    candidates = Array.from(new Set(candidates));
    const searchingOptions = word.startsWith("--");
    if (searchingOptions) {
      word = word.slice(2);
      candidates = candidates.map((candidate) => candidate.slice(2));
    }
    let similar = [];
    let bestDistance = maxDistance;
    const minSimilarity = 0.4;
    candidates.forEach((candidate) => {
      if (candidate.length <= 1)
        return;
      const distance = editDistance(word, candidate);
      const length = Math.max(word.length, candidate.length);
      const similarity = (length - distance) / length;
      if (similarity > minSimilarity) {
        if (distance < bestDistance) {
          bestDistance = distance;
          similar = [candidate];
        } else if (distance === bestDistance) {
          similar.push(candidate);
        }
      }
    });
    similar.sort((a, b) => a.localeCompare(b));
    if (searchingOptions) {
      similar = similar.map((candidate) => `--${candidate}`);
    }
    if (similar.length > 1) {
      return `
(Did you mean one of ${similar.join(", ")}?)`;
    }
    if (similar.length === 1) {
      return `
(Did you mean ${similar[0]}?)`;
    }
    return "";
  }
  exports.suggestSimilar = suggestSimilar;
});

// .specify/scripts/ts/node_modules/commander/lib/command.js
var require_command = __commonJS(function(exports) {
  var EventEmitter = __require("node:events").EventEmitter;
  var childProcess = __require("node:child_process");
  var path = __require("node:path");
  var fs = __require("node:fs");
  var process2 = __require("node:process");
  var { Argument, humanReadableArgName } = require_argument();
  var { CommanderError } = require_error();
  var { Help, stripColor } = require_help();
  var { Option, DualOptions } = require_option();
  var { suggestSimilar } = require_suggestSimilar();

  class Command extends EventEmitter {
    constructor(name) {
      super();
      this.commands = [];
      this.options = [];
      this.parent = null;
      this._allowUnknownOption = false;
      this._allowExcessArguments = false;
      this.registeredArguments = [];
      this._args = this.registeredArguments;
      this.args = [];
      this.rawArgs = [];
      this.processedArgs = [];
      this._scriptPath = null;
      this._name = name || "";
      this._optionValues = {};
      this._optionValueSources = {};
      this._storeOptionsAsProperties = false;
      this._actionHandler = null;
      this._executableHandler = false;
      this._executableFile = null;
      this._executableDir = null;
      this._defaultCommandName = null;
      this._exitCallback = null;
      this._aliases = [];
      this._combineFlagAndOptionalValue = true;
      this._description = "";
      this._summary = "";
      this._argsDescription = undefined;
      this._enablePositionalOptions = false;
      this._passThroughOptions = false;
      this._lifeCycleHooks = {};
      this._showHelpAfterError = false;
      this._showSuggestionAfterError = true;
      this._savedState = null;
      this._outputConfiguration = {
        writeOut: (str) => process2.stdout.write(str),
        writeErr: (str) => process2.stderr.write(str),
        outputError: (str, write) => write(str),
        getOutHelpWidth: () => process2.stdout.isTTY ? process2.stdout.columns : undefined,
        getErrHelpWidth: () => process2.stderr.isTTY ? process2.stderr.columns : undefined,
        getOutHasColors: () => useColor() ?? (process2.stdout.isTTY && process2.stdout.hasColors?.()),
        getErrHasColors: () => useColor() ?? (process2.stderr.isTTY && process2.stderr.hasColors?.()),
        stripColor: (str) => stripColor(str)
      };
      this._hidden = false;
      this._helpOption = undefined;
      this._addImplicitHelpCommand = undefined;
      this._helpCommand = undefined;
      this._helpConfiguration = {};
    }
    copyInheritedSettings(sourceCommand) {
      this._outputConfiguration = sourceCommand._outputConfiguration;
      this._helpOption = sourceCommand._helpOption;
      this._helpCommand = sourceCommand._helpCommand;
      this._helpConfiguration = sourceCommand._helpConfiguration;
      this._exitCallback = sourceCommand._exitCallback;
      this._storeOptionsAsProperties = sourceCommand._storeOptionsAsProperties;
      this._combineFlagAndOptionalValue = sourceCommand._combineFlagAndOptionalValue;
      this._allowExcessArguments = sourceCommand._allowExcessArguments;
      this._enablePositionalOptions = sourceCommand._enablePositionalOptions;
      this._showHelpAfterError = sourceCommand._showHelpAfterError;
      this._showSuggestionAfterError = sourceCommand._showSuggestionAfterError;
      return this;
    }
    _getCommandAndAncestors() {
      const result = [];
      for (let command = this;command; command = command.parent) {
        result.push(command);
      }
      return result;
    }
    command(nameAndArgs, actionOptsOrExecDesc, execOpts) {
      let desc = actionOptsOrExecDesc;
      let opts = execOpts;
      if (typeof desc === "object" && desc !== null) {
        opts = desc;
        desc = null;
      }
      opts = opts || {};
      const [, name, args] = nameAndArgs.match(/([^ ]+) *(.*)/);
      const cmd = this.createCommand(name);
      if (desc) {
        cmd.description(desc);
        cmd._executableHandler = true;
      }
      if (opts.isDefault)
        this._defaultCommandName = cmd._name;
      cmd._hidden = !!(opts.noHelp || opts.hidden);
      cmd._executableFile = opts.executableFile || null;
      if (args)
        cmd.arguments(args);
      this._registerCommand(cmd);
      cmd.parent = this;
      cmd.copyInheritedSettings(this);
      if (desc)
        return this;
      return cmd;
    }
    createCommand(name) {
      return new Command(name);
    }
    createHelp() {
      return Object.assign(new Help, this.configureHelp());
    }
    configureHelp(configuration) {
      if (configuration === undefined)
        return this._helpConfiguration;
      this._helpConfiguration = configuration;
      return this;
    }
    configureOutput(configuration) {
      if (configuration === undefined)
        return this._outputConfiguration;
      Object.assign(this._outputConfiguration, configuration);
      return this;
    }
    showHelpAfterError(displayHelp = true) {
      if (typeof displayHelp !== "string")
        displayHelp = !!displayHelp;
      this._showHelpAfterError = displayHelp;
      return this;
    }
    showSuggestionAfterError(displaySuggestion = true) {
      this._showSuggestionAfterError = !!displaySuggestion;
      return this;
    }
    addCommand(cmd, opts) {
      if (!cmd._name) {
        throw new Error(`Command passed to .addCommand() must have a name
- specify the name in Command constructor or using .name()`);
      }
      opts = opts || {};
      if (opts.isDefault)
        this._defaultCommandName = cmd._name;
      if (opts.noHelp || opts.hidden)
        cmd._hidden = true;
      this._registerCommand(cmd);
      cmd.parent = this;
      cmd._checkForBrokenPassThrough();
      return this;
    }
    createArgument(name, description) {
      return new Argument(name, description);
    }
    argument(name, description, fn, defaultValue) {
      const argument = this.createArgument(name, description);
      if (typeof fn === "function") {
        argument.default(defaultValue).argParser(fn);
      } else {
        argument.default(fn);
      }
      this.addArgument(argument);
      return this;
    }
    arguments(names) {
      names.trim().split(/ +/).forEach((detail) => {
        this.argument(detail);
      });
      return this;
    }
    addArgument(argument) {
      const previousArgument = this.registeredArguments.slice(-1)[0];
      if (previousArgument && previousArgument.variadic) {
        throw new Error(`only the last argument can be variadic '${previousArgument.name()}'`);
      }
      if (argument.required && argument.defaultValue !== undefined && argument.parseArg === undefined) {
        throw new Error(`a default value for a required argument is never used: '${argument.name()}'`);
      }
      this.registeredArguments.push(argument);
      return this;
    }
    helpCommand(enableOrNameAndArgs, description) {
      if (typeof enableOrNameAndArgs === "boolean") {
        this._addImplicitHelpCommand = enableOrNameAndArgs;
        return this;
      }
      enableOrNameAndArgs = enableOrNameAndArgs ?? "help [command]";
      const [, helpName, helpArgs] = enableOrNameAndArgs.match(/([^ ]+) *(.*)/);
      const helpDescription = description ?? "display help for command";
      const helpCommand = this.createCommand(helpName);
      helpCommand.helpOption(false);
      if (helpArgs)
        helpCommand.arguments(helpArgs);
      if (helpDescription)
        helpCommand.description(helpDescription);
      this._addImplicitHelpCommand = true;
      this._helpCommand = helpCommand;
      return this;
    }
    addHelpCommand(helpCommand, deprecatedDescription) {
      if (typeof helpCommand !== "object") {
        this.helpCommand(helpCommand, deprecatedDescription);
        return this;
      }
      this._addImplicitHelpCommand = true;
      this._helpCommand = helpCommand;
      return this;
    }
    _getHelpCommand() {
      const hasImplicitHelpCommand = this._addImplicitHelpCommand ?? (this.commands.length && !this._actionHandler && !this._findCommand("help"));
      if (hasImplicitHelpCommand) {
        if (this._helpCommand === undefined) {
          this.helpCommand(undefined, undefined);
        }
        return this._helpCommand;
      }
      return null;
    }
    hook(event, listener) {
      const allowedValues = ["preSubcommand", "preAction", "postAction"];
      if (!allowedValues.includes(event)) {
        throw new Error(`Unexpected value for event passed to hook : '${event}'.
Expecting one of '${allowedValues.join("', '")}'`);
      }
      if (this._lifeCycleHooks[event]) {
        this._lifeCycleHooks[event].push(listener);
      } else {
        this._lifeCycleHooks[event] = [listener];
      }
      return this;
    }
    exitOverride(fn) {
      if (fn) {
        this._exitCallback = fn;
      } else {
        this._exitCallback = (err) => {
          if (err.code !== "commander.executeSubCommandAsync") {
            throw err;
          }
        };
      }
      return this;
    }
    _exit(exitCode, code, message) {
      if (this._exitCallback) {
        this._exitCallback(new CommanderError(exitCode, code, message));
      }
      process2.exit(exitCode);
    }
    action(fn) {
      const listener = (args) => {
        const expectedArgsCount = this.registeredArguments.length;
        const actionArgs = args.slice(0, expectedArgsCount);
        if (this._storeOptionsAsProperties) {
          actionArgs[expectedArgsCount] = this;
        } else {
          actionArgs[expectedArgsCount] = this.opts();
        }
        actionArgs.push(this);
        return fn.apply(this, actionArgs);
      };
      this._actionHandler = listener;
      return this;
    }
    createOption(flags, description) {
      return new Option(flags, description);
    }
    _callParseArg(target, value, previous, invalidArgumentMessage) {
      try {
        return target.parseArg(value, previous);
      } catch (err) {
        if (err.code === "commander.invalidArgument") {
          const message = `${invalidArgumentMessage} ${err.message}`;
          this.error(message, { exitCode: err.exitCode, code: err.code });
        }
        throw err;
      }
    }
    _registerOption(option) {
      const matchingOption = option.short && this._findOption(option.short) || option.long && this._findOption(option.long);
      if (matchingOption) {
        const matchingFlag = option.long && this._findOption(option.long) ? option.long : option.short;
        throw new Error(`Cannot add option '${option.flags}'${this._name && ` to command '${this._name}'`} due to conflicting flag '${matchingFlag}'
-  already used by option '${matchingOption.flags}'`);
      }
      this.options.push(option);
    }
    _registerCommand(command) {
      const knownBy = (cmd) => {
        return [cmd.name()].concat(cmd.aliases());
      };
      const alreadyUsed = knownBy(command).find((name) => this._findCommand(name));
      if (alreadyUsed) {
        const existingCmd = knownBy(this._findCommand(alreadyUsed)).join("|");
        const newCmd = knownBy(command).join("|");
        throw new Error(`cannot add command '${newCmd}' as already have command '${existingCmd}'`);
      }
      this.commands.push(command);
    }
    addOption(option) {
      this._registerOption(option);
      const oname = option.name();
      const name = option.attributeName();
      if (option.negate) {
        const positiveLongFlag = option.long.replace(/^--no-/, "--");
        if (!this._findOption(positiveLongFlag)) {
          this.setOptionValueWithSource(name, option.defaultValue === undefined ? true : option.defaultValue, "default");
        }
      } else if (option.defaultValue !== undefined) {
        this.setOptionValueWithSource(name, option.defaultValue, "default");
      }
      const handleOptionValue = (val, invalidValueMessage, valueSource) => {
        if (val == null && option.presetArg !== undefined) {
          val = option.presetArg;
        }
        const oldValue = this.getOptionValue(name);
        if (val !== null && option.parseArg) {
          val = this._callParseArg(option, val, oldValue, invalidValueMessage);
        } else if (val !== null && option.variadic) {
          val = option._concatValue(val, oldValue);
        }
        if (val == null) {
          if (option.negate) {
            val = false;
          } else if (option.isBoolean() || option.optional) {
            val = true;
          } else {
            val = "";
          }
        }
        this.setOptionValueWithSource(name, val, valueSource);
      };
      this.on("option:" + oname, (val) => {
        const invalidValueMessage = `error: option '${option.flags}' argument '${val}' is invalid.`;
        handleOptionValue(val, invalidValueMessage, "cli");
      });
      if (option.envVar) {
        this.on("optionEnv:" + oname, (val) => {
          const invalidValueMessage = `error: option '${option.flags}' value '${val}' from env '${option.envVar}' is invalid.`;
          handleOptionValue(val, invalidValueMessage, "env");
        });
      }
      return this;
    }
    _optionEx(config, flags, description, fn, defaultValue) {
      if (typeof flags === "object" && flags instanceof Option) {
        throw new Error("To add an Option object use addOption() instead of option() or requiredOption()");
      }
      const option = this.createOption(flags, description);
      option.makeOptionMandatory(!!config.mandatory);
      if (typeof fn === "function") {
        option.default(defaultValue).argParser(fn);
      } else if (fn instanceof RegExp) {
        const regex = fn;
        fn = (val, def) => {
          const m = regex.exec(val);
          return m ? m[0] : def;
        };
        option.default(defaultValue).argParser(fn);
      } else {
        option.default(fn);
      }
      return this.addOption(option);
    }
    option(flags, description, parseArg, defaultValue) {
      return this._optionEx({}, flags, description, parseArg, defaultValue);
    }
    requiredOption(flags, description, parseArg, defaultValue) {
      return this._optionEx({ mandatory: true }, flags, description, parseArg, defaultValue);
    }
    combineFlagAndOptionalValue(combine = true) {
      this._combineFlagAndOptionalValue = !!combine;
      return this;
    }
    allowUnknownOption(allowUnknown = true) {
      this._allowUnknownOption = !!allowUnknown;
      return this;
    }
    allowExcessArguments(allowExcess = true) {
      this._allowExcessArguments = !!allowExcess;
      return this;
    }
    enablePositionalOptions(positional = true) {
      this._enablePositionalOptions = !!positional;
      return this;
    }
    passThroughOptions(passThrough = true) {
      this._passThroughOptions = !!passThrough;
      this._checkForBrokenPassThrough();
      return this;
    }
    _checkForBrokenPassThrough() {
      if (this.parent && this._passThroughOptions && !this.parent._enablePositionalOptions) {
        throw new Error(`passThroughOptions cannot be used for '${this._name}' without turning on enablePositionalOptions for parent command(s)`);
      }
    }
    storeOptionsAsProperties(storeAsProperties = true) {
      if (this.options.length) {
        throw new Error("call .storeOptionsAsProperties() before adding options");
      }
      if (Object.keys(this._optionValues).length) {
        throw new Error("call .storeOptionsAsProperties() before setting option values");
      }
      this._storeOptionsAsProperties = !!storeAsProperties;
      return this;
    }
    getOptionValue(key) {
      if (this._storeOptionsAsProperties) {
        return this[key];
      }
      return this._optionValues[key];
    }
    setOptionValue(key, value) {
      return this.setOptionValueWithSource(key, value, undefined);
    }
    setOptionValueWithSource(key, value, source) {
      if (this._storeOptionsAsProperties) {
        this[key] = value;
      } else {
        this._optionValues[key] = value;
      }
      this._optionValueSources[key] = source;
      return this;
    }
    getOptionValueSource(key) {
      return this._optionValueSources[key];
    }
    getOptionValueSourceWithGlobals(key) {
      let source;
      this._getCommandAndAncestors().forEach((cmd) => {
        if (cmd.getOptionValueSource(key) !== undefined) {
          source = cmd.getOptionValueSource(key);
        }
      });
      return source;
    }
    _prepareUserArgs(argv2, parseOptions) {
      if (argv2 !== undefined && !Array.isArray(argv2)) {
        throw new Error("first parameter to parse must be array or undefined");
      }
      parseOptions = parseOptions || {};
      if (argv2 === undefined && parseOptions.from === undefined) {
        if (process2.versions?.electron) {
          parseOptions.from = "electron";
        }
        const execArgv2 = process2.execArgv ?? [];
        if (execArgv2.includes("-e") || execArgv2.includes("--eval") || execArgv2.includes("-p") || execArgv2.includes("--print")) {
          parseOptions.from = "eval";
        }
      }
      if (argv2 === undefined) {
        argv2 = process2.argv;
      }
      this.rawArgs = argv2.slice();
      let userArgs;
      switch (parseOptions.from) {
        case undefined:
        case "node":
          this._scriptPath = argv2[1];
          userArgs = argv2.slice(2);
          break;
        case "electron":
          if (process2.defaultApp) {
            this._scriptPath = argv2[1];
            userArgs = argv2.slice(2);
          } else {
            userArgs = argv2.slice(1);
          }
          break;
        case "user":
          userArgs = argv2.slice(0);
          break;
        case "eval":
          userArgs = argv2.slice(1);
          break;
        default:
          throw new Error(`unexpected parse option { from: '${parseOptions.from}' }`);
      }
      if (!this._name && this._scriptPath)
        this.nameFromFilename(this._scriptPath);
      this._name = this._name || "program";
      return userArgs;
    }
    parse(argv, parseOptions) {
      this._prepareForParse();
      const userArgs = this._prepareUserArgs(argv, parseOptions);
      this._parseCommand([], userArgs);
      return this;
    }
    async parseAsync(argv, parseOptions) {
      this._prepareForParse();
      const userArgs = this._prepareUserArgs(argv, parseOptions);
      await this._parseCommand([], userArgs);
      return this;
    }
    _prepareForParse() {
      if (this._savedState === null) {
        this.saveStateBeforeParse();
      } else {
        this.restoreStateBeforeParse();
      }
    }
    saveStateBeforeParse() {
      this._savedState = {
        _name: this._name,
        _optionValues: { ...this._optionValues },
        _optionValueSources: { ...this._optionValueSources }
      };
    }
    restoreStateBeforeParse() {
      if (this._storeOptionsAsProperties)
        throw new Error(`Can not call parse again when storeOptionsAsProperties is true.
- either make a new Command for each call to parse, or stop storing options as properties`);
      this._name = this._savedState._name;
      this._scriptPath = null;
      this.rawArgs = [];
      this._optionValues = { ...this._savedState._optionValues };
      this._optionValueSources = { ...this._savedState._optionValueSources };
      this.args = [];
      this.processedArgs = [];
    }
    _checkForMissingExecutable(executableFile, executableDir, subcommandName) {
      if (fs.existsSync(executableFile))
        return;
      const executableDirMessage = executableDir ? `searched for local subcommand relative to directory '${executableDir}'` : "no directory for search for local subcommand, use .executableDir() to supply a custom directory";
      const executableMissing = `'${executableFile}' does not exist
 - if '${subcommandName}' is not meant to be an executable command, remove description parameter from '.command()' and use '.description()' instead
 - if the default executable name is not suitable, use the executableFile option to supply a custom name or path
 - ${executableDirMessage}`;
      throw new Error(executableMissing);
    }
    _executeSubCommand(subcommand, args) {
      args = args.slice();
      let launchWithNode = false;
      const sourceExt = [".js", ".ts", ".tsx", ".mjs", ".cjs"];
      function findFile(baseDir, baseName) {
        const localBin = path.resolve(baseDir, baseName);
        if (fs.existsSync(localBin))
          return localBin;
        if (sourceExt.includes(path.extname(baseName)))
          return;
        const foundExt = sourceExt.find((ext) => fs.existsSync(`${localBin}${ext}`));
        if (foundExt)
          return `${localBin}${foundExt}`;
        return;
      }
      this._checkForMissingMandatoryOptions();
      this._checkForConflictingOptions();
      let executableFile = subcommand._executableFile || `${this._name}-${subcommand._name}`;
      let executableDir = this._executableDir || "";
      if (this._scriptPath) {
        let resolvedScriptPath;
        try {
          resolvedScriptPath = fs.realpathSync(this._scriptPath);
        } catch {
          resolvedScriptPath = this._scriptPath;
        }
        executableDir = path.resolve(path.dirname(resolvedScriptPath), executableDir);
      }
      if (executableDir) {
        let localFile = findFile(executableDir, executableFile);
        if (!localFile && !subcommand._executableFile && this._scriptPath) {
          const legacyName = path.basename(this._scriptPath, path.extname(this._scriptPath));
          if (legacyName !== this._name) {
            localFile = findFile(executableDir, `${legacyName}-${subcommand._name}`);
          }
        }
        executableFile = localFile || executableFile;
      }
      launchWithNode = sourceExt.includes(path.extname(executableFile));
      let proc;
      if (process2.platform !== "win32") {
        if (launchWithNode) {
          args.unshift(executableFile);
          args = incrementNodeInspectorPort(process2.execArgv).concat(args);
          proc = childProcess.spawn(process2.argv[0], args, { stdio: "inherit" });
        } else {
          proc = childProcess.spawn(executableFile, args, { stdio: "inherit" });
        }
      } else {
        this._checkForMissingExecutable(executableFile, executableDir, subcommand._name);
        args.unshift(executableFile);
        args = incrementNodeInspectorPort(process2.execArgv).concat(args);
        proc = childProcess.spawn(process2.execPath, args, { stdio: "inherit" });
      }
      if (!proc.killed) {
        const signals = ["SIGUSR1", "SIGUSR2", "SIGTERM", "SIGINT", "SIGHUP"];
        signals.forEach((signal) => {
          process2.on(signal, () => {
            if (proc.killed === false && proc.exitCode === null) {
              proc.kill(signal);
            }
          });
        });
      }
      const exitCallback = this._exitCallback;
      proc.on("close", (code) => {
        code = code ?? 1;
        if (!exitCallback) {
          process2.exit(code);
        } else {
          exitCallback(new CommanderError(code, "commander.executeSubCommandAsync", "(close)"));
        }
      });
      proc.on("error", (err) => {
        if (err.code === "ENOENT") {
          this._checkForMissingExecutable(executableFile, executableDir, subcommand._name);
        } else if (err.code === "EACCES") {
          throw new Error(`'${executableFile}' not executable`);
        }
        if (!exitCallback) {
          process2.exit(1);
        } else {
          const wrappedError = new CommanderError(1, "commander.executeSubCommandAsync", "(error)");
          wrappedError.nestedError = err;
          exitCallback(wrappedError);
        }
      });
      this.runningCommand = proc;
    }
    _dispatchSubcommand(commandName, operands, unknown) {
      const subCommand = this._findCommand(commandName);
      if (!subCommand)
        this.help({ error: true });
      subCommand._prepareForParse();
      let promiseChain;
      promiseChain = this._chainOrCallSubCommandHook(promiseChain, subCommand, "preSubcommand");
      promiseChain = this._chainOrCall(promiseChain, () => {
        if (subCommand._executableHandler) {
          this._executeSubCommand(subCommand, operands.concat(unknown));
        } else {
          return subCommand._parseCommand(operands, unknown);
        }
      });
      return promiseChain;
    }
    _dispatchHelpCommand(subcommandName) {
      if (!subcommandName) {
        this.help();
      }
      const subCommand = this._findCommand(subcommandName);
      if (subCommand && !subCommand._executableHandler) {
        subCommand.help();
      }
      return this._dispatchSubcommand(subcommandName, [], [this._getHelpOption()?.long ?? this._getHelpOption()?.short ?? "--help"]);
    }
    _checkNumberOfArguments() {
      this.registeredArguments.forEach((arg, i) => {
        if (arg.required && this.args[i] == null) {
          this.missingArgument(arg.name());
        }
      });
      if (this.registeredArguments.length > 0 && this.registeredArguments[this.registeredArguments.length - 1].variadic) {
        return;
      }
      if (this.args.length > this.registeredArguments.length) {
        this._excessArguments(this.args);
      }
    }
    _processArguments() {
      const myParseArg = (argument, value, previous) => {
        let parsedValue = value;
        if (value !== null && argument.parseArg) {
          const invalidValueMessage = `error: command-argument value '${value}' is invalid for argument '${argument.name()}'.`;
          parsedValue = this._callParseArg(argument, value, previous, invalidValueMessage);
        }
        return parsedValue;
      };
      this._checkNumberOfArguments();
      const processedArgs = [];
      this.registeredArguments.forEach((declaredArg, index) => {
        let value = declaredArg.defaultValue;
        if (declaredArg.variadic) {
          if (index < this.args.length) {
            value = this.args.slice(index);
            if (declaredArg.parseArg) {
              value = value.reduce((processed, v) => {
                return myParseArg(declaredArg, v, processed);
              }, declaredArg.defaultValue);
            }
          } else if (value === undefined) {
            value = [];
          }
        } else if (index < this.args.length) {
          value = this.args[index];
          if (declaredArg.parseArg) {
            value = myParseArg(declaredArg, value, declaredArg.defaultValue);
          }
        }
        processedArgs[index] = value;
      });
      this.processedArgs = processedArgs;
    }
    _chainOrCall(promise, fn) {
      if (promise && promise.then && typeof promise.then === "function") {
        return promise.then(() => fn());
      }
      return fn();
    }
    _chainOrCallHooks(promise, event) {
      let result = promise;
      const hooks = [];
      this._getCommandAndAncestors().reverse().filter((cmd) => cmd._lifeCycleHooks[event] !== undefined).forEach((hookedCommand) => {
        hookedCommand._lifeCycleHooks[event].forEach((callback) => {
          hooks.push({ hookedCommand, callback });
        });
      });
      if (event === "postAction") {
        hooks.reverse();
      }
      hooks.forEach((hookDetail) => {
        result = this._chainOrCall(result, () => {
          return hookDetail.callback(hookDetail.hookedCommand, this);
        });
      });
      return result;
    }
    _chainOrCallSubCommandHook(promise, subCommand, event) {
      let result = promise;
      if (this._lifeCycleHooks[event] !== undefined) {
        this._lifeCycleHooks[event].forEach((hook) => {
          result = this._chainOrCall(result, () => {
            return hook(this, subCommand);
          });
        });
      }
      return result;
    }
    _parseCommand(operands, unknown) {
      const parsed = this.parseOptions(unknown);
      this._parseOptionsEnv();
      this._parseOptionsImplied();
      operands = operands.concat(parsed.operands);
      unknown = parsed.unknown;
      this.args = operands.concat(unknown);
      if (operands && this._findCommand(operands[0])) {
        return this._dispatchSubcommand(operands[0], operands.slice(1), unknown);
      }
      if (this._getHelpCommand() && operands[0] === this._getHelpCommand().name()) {
        return this._dispatchHelpCommand(operands[1]);
      }
      if (this._defaultCommandName) {
        this._outputHelpIfRequested(unknown);
        return this._dispatchSubcommand(this._defaultCommandName, operands, unknown);
      }
      if (this.commands.length && this.args.length === 0 && !this._actionHandler && !this._defaultCommandName) {
        this.help({ error: true });
      }
      this._outputHelpIfRequested(parsed.unknown);
      this._checkForMissingMandatoryOptions();
      this._checkForConflictingOptions();
      const checkForUnknownOptions = () => {
        if (parsed.unknown.length > 0) {
          this.unknownOption(parsed.unknown[0]);
        }
      };
      const commandEvent = `command:${this.name()}`;
      if (this._actionHandler) {
        checkForUnknownOptions();
        this._processArguments();
        let promiseChain;
        promiseChain = this._chainOrCallHooks(promiseChain, "preAction");
        promiseChain = this._chainOrCall(promiseChain, () => this._actionHandler(this.processedArgs));
        if (this.parent) {
          promiseChain = this._chainOrCall(promiseChain, () => {
            this.parent.emit(commandEvent, operands, unknown);
          });
        }
        promiseChain = this._chainOrCallHooks(promiseChain, "postAction");
        return promiseChain;
      }
      if (this.parent && this.parent.listenerCount(commandEvent)) {
        checkForUnknownOptions();
        this._processArguments();
        this.parent.emit(commandEvent, operands, unknown);
      } else if (operands.length) {
        if (this._findCommand("*")) {
          return this._dispatchSubcommand("*", operands, unknown);
        }
        if (this.listenerCount("command:*")) {
          this.emit("command:*", operands, unknown);
        } else if (this.commands.length) {
          this.unknownCommand();
        } else {
          checkForUnknownOptions();
          this._processArguments();
        }
      } else if (this.commands.length) {
        checkForUnknownOptions();
        this.help({ error: true });
      } else {
        checkForUnknownOptions();
        this._processArguments();
      }
    }
    _findCommand(name) {
      if (!name)
        return;
      return this.commands.find((cmd) => cmd._name === name || cmd._aliases.includes(name));
    }
    _findOption(arg) {
      return this.options.find((option) => option.is(arg));
    }
    _checkForMissingMandatoryOptions() {
      this._getCommandAndAncestors().forEach((cmd) => {
        cmd.options.forEach((anOption) => {
          if (anOption.mandatory && cmd.getOptionValue(anOption.attributeName()) === undefined) {
            cmd.missingMandatoryOptionValue(anOption);
          }
        });
      });
    }
    _checkForConflictingLocalOptions() {
      const definedNonDefaultOptions = this.options.filter((option) => {
        const optionKey = option.attributeName();
        if (this.getOptionValue(optionKey) === undefined) {
          return false;
        }
        return this.getOptionValueSource(optionKey) !== "default";
      });
      const optionsWithConflicting = definedNonDefaultOptions.filter((option) => option.conflictsWith.length > 0);
      optionsWithConflicting.forEach((option) => {
        const conflictingAndDefined = definedNonDefaultOptions.find((defined) => option.conflictsWith.includes(defined.attributeName()));
        if (conflictingAndDefined) {
          this._conflictingOption(option, conflictingAndDefined);
        }
      });
    }
    _checkForConflictingOptions() {
      this._getCommandAndAncestors().forEach((cmd) => {
        cmd._checkForConflictingLocalOptions();
      });
    }
    parseOptions(argv) {
      const operands = [];
      const unknown = [];
      let dest = operands;
      const args = argv.slice();
      function maybeOption(arg) {
        return arg.length > 1 && arg[0] === "-";
      }
      let activeVariadicOption = null;
      while (args.length) {
        const arg = args.shift();
        if (arg === "--") {
          if (dest === unknown)
            dest.push(arg);
          dest.push(...args);
          break;
        }
        if (activeVariadicOption && !maybeOption(arg)) {
          this.emit(`option:${activeVariadicOption.name()}`, arg);
          continue;
        }
        activeVariadicOption = null;
        if (maybeOption(arg)) {
          const option = this._findOption(arg);
          if (option) {
            if (option.required) {
              const value = args.shift();
              if (value === undefined)
                this.optionMissingArgument(option);
              this.emit(`option:${option.name()}`, value);
            } else if (option.optional) {
              let value = null;
              if (args.length > 0 && !maybeOption(args[0])) {
                value = args.shift();
              }
              this.emit(`option:${option.name()}`, value);
            } else {
              this.emit(`option:${option.name()}`);
            }
            activeVariadicOption = option.variadic ? option : null;
            continue;
          }
        }
        if (arg.length > 2 && arg[0] === "-" && arg[1] !== "-") {
          const option = this._findOption(`-${arg[1]}`);
          if (option) {
            if (option.required || option.optional && this._combineFlagAndOptionalValue) {
              this.emit(`option:${option.name()}`, arg.slice(2));
            } else {
              this.emit(`option:${option.name()}`);
              args.unshift(`-${arg.slice(2)}`);
            }
            continue;
          }
        }
        if (/^--[^=]+=/.test(arg)) {
          const index = arg.indexOf("=");
          const option = this._findOption(arg.slice(0, index));
          if (option && (option.required || option.optional)) {
            this.emit(`option:${option.name()}`, arg.slice(index + 1));
            continue;
          }
        }
        if (maybeOption(arg)) {
          dest = unknown;
        }
        if ((this._enablePositionalOptions || this._passThroughOptions) && operands.length === 0 && unknown.length === 0) {
          if (this._findCommand(arg)) {
            operands.push(arg);
            if (args.length > 0)
              unknown.push(...args);
            break;
          } else if (this._getHelpCommand() && arg === this._getHelpCommand().name()) {
            operands.push(arg);
            if (args.length > 0)
              operands.push(...args);
            break;
          } else if (this._defaultCommandName) {
            unknown.push(arg);
            if (args.length > 0)
              unknown.push(...args);
            break;
          }
        }
        if (this._passThroughOptions) {
          dest.push(arg);
          if (args.length > 0)
            dest.push(...args);
          break;
        }
        dest.push(arg);
      }
      return { operands, unknown };
    }
    opts() {
      if (this._storeOptionsAsProperties) {
        const result = {};
        const len = this.options.length;
        for (let i = 0;i < len; i++) {
          const key = this.options[i].attributeName();
          result[key] = key === this._versionOptionName ? this._version : this[key];
        }
        return result;
      }
      return this._optionValues;
    }
    optsWithGlobals() {
      return this._getCommandAndAncestors().reduce((combinedOptions, cmd) => Object.assign(combinedOptions, cmd.opts()), {});
    }
    error(message, errorOptions) {
      this._outputConfiguration.outputError(`${message}
`, this._outputConfiguration.writeErr);
      if (typeof this._showHelpAfterError === "string") {
        this._outputConfiguration.writeErr(`${this._showHelpAfterError}
`);
      } else if (this._showHelpAfterError) {
        this._outputConfiguration.writeErr(`
`);
        this.outputHelp({ error: true });
      }
      const config = errorOptions || {};
      const exitCode = config.exitCode || 1;
      const code = config.code || "commander.error";
      this._exit(exitCode, code, message);
    }
    _parseOptionsEnv() {
      this.options.forEach((option) => {
        if (option.envVar && option.envVar in process2.env) {
          const optionKey = option.attributeName();
          if (this.getOptionValue(optionKey) === undefined || ["default", "config", "env"].includes(this.getOptionValueSource(optionKey))) {
            if (option.required || option.optional) {
              this.emit(`optionEnv:${option.name()}`, process2.env[option.envVar]);
            } else {
              this.emit(`optionEnv:${option.name()}`);
            }
          }
        }
      });
    }
    _parseOptionsImplied() {
      const dualHelper = new DualOptions(this.options);
      const hasCustomOptionValue = (optionKey) => {
        return this.getOptionValue(optionKey) !== undefined && !["default", "implied"].includes(this.getOptionValueSource(optionKey));
      };
      this.options.filter((option) => option.implied !== undefined && hasCustomOptionValue(option.attributeName()) && dualHelper.valueFromOption(this.getOptionValue(option.attributeName()), option)).forEach((option) => {
        Object.keys(option.implied).filter((impliedKey) => !hasCustomOptionValue(impliedKey)).forEach((impliedKey) => {
          this.setOptionValueWithSource(impliedKey, option.implied[impliedKey], "implied");
        });
      });
    }
    missingArgument(name) {
      const message = `error: missing required argument '${name}'`;
      this.error(message, { code: "commander.missingArgument" });
    }
    optionMissingArgument(option) {
      const message = `error: option '${option.flags}' argument missing`;
      this.error(message, { code: "commander.optionMissingArgument" });
    }
    missingMandatoryOptionValue(option) {
      const message = `error: required option '${option.flags}' not specified`;
      this.error(message, { code: "commander.missingMandatoryOptionValue" });
    }
    _conflictingOption(option, conflictingOption) {
      const findBestOptionFromValue = (option) => {
        const optionKey = option.attributeName();
        const optionValue = this.getOptionValue(optionKey);
        const negativeOption = this.options.find((target) => target.negate && optionKey === target.attributeName());
        const positiveOption = this.options.find((target) => !target.negate && optionKey === target.attributeName());
        if (negativeOption && (negativeOption.presetArg === undefined && optionValue === false || negativeOption.presetArg !== undefined && optionValue === negativeOption.presetArg)) {
          return negativeOption;
        }
        return positiveOption || option;
      };
      const getErrorMessage = (option) => {
        const bestOption = findBestOptionFromValue(option);
        const optionKey = bestOption.attributeName();
        const source = this.getOptionValueSource(optionKey);
        if (source === "env") {
          return `environment variable '${bestOption.envVar}'`;
        }
        return `option '${bestOption.flags}'`;
      };
      const message = `error: ${getErrorMessage(option)} cannot be used with ${getErrorMessage(conflictingOption)}`;
      this.error(message, { code: "commander.conflictingOption" });
    }
    unknownOption(flag) {
      if (this._allowUnknownOption)
        return;
      let suggestion = "";
      if (flag.startsWith("--") && this._showSuggestionAfterError) {
        let candidateFlags = [];
        let command = this;
        do {
          const moreFlags = command.createHelp().visibleOptions(command).filter((option) => option.long).map((option) => option.long);
          candidateFlags = candidateFlags.concat(moreFlags);
          command = command.parent;
        } while (command && !command._enablePositionalOptions);
        suggestion = suggestSimilar(flag, candidateFlags);
      }
      const message = `error: unknown option '${flag}'${suggestion}`;
      this.error(message, { code: "commander.unknownOption" });
    }
    _excessArguments(receivedArgs) {
      if (this._allowExcessArguments)
        return;
      const expected = this.registeredArguments.length;
      const s = expected === 1 ? "" : "s";
      const forSubcommand = this.parent ? ` for '${this.name()}'` : "";
      const message = `error: too many arguments${forSubcommand}. Expected ${expected} argument${s} but got ${receivedArgs.length}.`;
      this.error(message, { code: "commander.excessArguments" });
    }
    unknownCommand() {
      const unknownName = this.args[0];
      let suggestion = "";
      if (this._showSuggestionAfterError) {
        const candidateNames = [];
        this.createHelp().visibleCommands(this).forEach((command) => {
          candidateNames.push(command.name());
          if (command.alias())
            candidateNames.push(command.alias());
        });
        suggestion = suggestSimilar(unknownName, candidateNames);
      }
      const message = `error: unknown command '${unknownName}'${suggestion}`;
      this.error(message, { code: "commander.unknownCommand" });
    }
    version(str, flags, description) {
      if (str === undefined)
        return this._version;
      this._version = str;
      flags = flags || "-V, --version";
      description = description || "output the version number";
      const versionOption = this.createOption(flags, description);
      this._versionOptionName = versionOption.attributeName();
      this._registerOption(versionOption);
      this.on("option:" + versionOption.name(), () => {
        this._outputConfiguration.writeOut(`${str}
`);
        this._exit(0, "commander.version", str);
      });
      return this;
    }
    description(str, argsDescription) {
      if (str === undefined && argsDescription === undefined)
        return this._description;
      this._description = str;
      if (argsDescription) {
        this._argsDescription = argsDescription;
      }
      return this;
    }
    summary(str) {
      if (str === undefined)
        return this._summary;
      this._summary = str;
      return this;
    }
    alias(alias) {
      if (alias === undefined)
        return this._aliases[0];
      let command = this;
      if (this.commands.length !== 0 && this.commands[this.commands.length - 1]._executableHandler) {
        command = this.commands[this.commands.length - 1];
      }
      if (alias === command._name)
        throw new Error("Command alias can't be the same as its name");
      const matchingCommand = this.parent?._findCommand(alias);
      if (matchingCommand) {
        const existingCmd = [matchingCommand.name()].concat(matchingCommand.aliases()).join("|");
        throw new Error(`cannot add alias '${alias}' to command '${this.name()}' as already have command '${existingCmd}'`);
      }
      command._aliases.push(alias);
      return this;
    }
    aliases(aliases) {
      if (aliases === undefined)
        return this._aliases;
      aliases.forEach((alias) => this.alias(alias));
      return this;
    }
    usage(str) {
      if (str === undefined) {
        if (this._usage)
          return this._usage;
        const args = this.registeredArguments.map((arg) => {
          return humanReadableArgName(arg);
        });
        return [].concat(this.options.length || this._helpOption !== null ? "[options]" : [], this.commands.length ? "[command]" : [], this.registeredArguments.length ? args : []).join(" ");
      }
      this._usage = str;
      return this;
    }
    name(str) {
      if (str === undefined)
        return this._name;
      this._name = str;
      return this;
    }
    nameFromFilename(filename) {
      this._name = path.basename(filename, path.extname(filename));
      return this;
    }
    executableDir(path) {
      if (path === undefined)
        return this._executableDir;
      this._executableDir = path;
      return this;
    }
    helpInformation(contextOptions) {
      const helper = this.createHelp();
      const context = this._getOutputContext(contextOptions);
      helper.prepareContext({
        error: context.error,
        helpWidth: context.helpWidth,
        outputHasColors: context.hasColors
      });
      const text = helper.formatHelp(this, helper);
      if (context.hasColors)
        return text;
      return this._outputConfiguration.stripColor(text);
    }
    _getOutputContext(contextOptions) {
      contextOptions = contextOptions || {};
      const error = !!contextOptions.error;
      let baseWrite;
      let hasColors;
      let helpWidth;
      if (error) {
        baseWrite = (str) => this._outputConfiguration.writeErr(str);
        hasColors = this._outputConfiguration.getErrHasColors();
        helpWidth = this._outputConfiguration.getErrHelpWidth();
      } else {
        baseWrite = (str) => this._outputConfiguration.writeOut(str);
        hasColors = this._outputConfiguration.getOutHasColors();
        helpWidth = this._outputConfiguration.getOutHelpWidth();
      }
      const write = (str) => {
        if (!hasColors)
          str = this._outputConfiguration.stripColor(str);
        return baseWrite(str);
      };
      return { error, write, hasColors, helpWidth };
    }
    outputHelp(contextOptions) {
      let deprecatedCallback;
      if (typeof contextOptions === "function") {
        deprecatedCallback = contextOptions;
        contextOptions = undefined;
      }
      const outputContext = this._getOutputContext(contextOptions);
      const eventContext = {
        error: outputContext.error,
        write: outputContext.write,
        command: this
      };
      this._getCommandAndAncestors().reverse().forEach((command) => command.emit("beforeAllHelp", eventContext));
      this.emit("beforeHelp", eventContext);
      let helpInformation = this.helpInformation({ error: outputContext.error });
      if (deprecatedCallback) {
        helpInformation = deprecatedCallback(helpInformation);
        if (typeof helpInformation !== "string" && !Buffer.isBuffer(helpInformation)) {
          throw new Error("outputHelp callback must return a string or a Buffer");
        }
      }
      outputContext.write(helpInformation);
      if (this._getHelpOption()?.long) {
        this.emit(this._getHelpOption().long);
      }
      this.emit("afterHelp", eventContext);
      this._getCommandAndAncestors().forEach((command) => command.emit("afterAllHelp", eventContext));
    }
    helpOption(flags, description) {
      if (typeof flags === "boolean") {
        if (flags) {
          this._helpOption = this._helpOption ?? undefined;
        } else {
          this._helpOption = null;
        }
        return this;
      }
      flags = flags ?? "-h, --help";
      description = description ?? "display help for command";
      this._helpOption = this.createOption(flags, description);
      return this;
    }
    _getHelpOption() {
      if (this._helpOption === undefined) {
        this.helpOption(undefined, undefined);
      }
      return this._helpOption;
    }
    addHelpOption(option) {
      this._helpOption = option;
      return this;
    }
    help(contextOptions) {
      this.outputHelp(contextOptions);
      let exitCode2 = Number(process2.exitCode ?? 0);
      if (exitCode2 === 0 && contextOptions && typeof contextOptions !== "function" && contextOptions.error) {
        exitCode2 = 1;
      }
      this._exit(exitCode2, "commander.help", "(outputHelp)");
    }
    addHelpText(position, text) {
      const allowedValues = ["beforeAll", "before", "after", "afterAll"];
      if (!allowedValues.includes(position)) {
        throw new Error(`Unexpected value for position to addHelpText.
Expecting one of '${allowedValues.join("', '")}'`);
      }
      const helpEvent = `${position}Help`;
      this.on(helpEvent, (context) => {
        let helpStr;
        if (typeof text === "function") {
          helpStr = text({ error: context.error, command: context.command });
        } else {
          helpStr = text;
        }
        if (helpStr) {
          context.write(`${helpStr}
`);
        }
      });
      return this;
    }
    _outputHelpIfRequested(args) {
      const helpOption = this._getHelpOption();
      const helpRequested = helpOption && args.find((arg) => helpOption.is(arg));
      if (helpRequested) {
        this.outputHelp();
        this._exit(0, "commander.helpDisplayed", "(outputHelp)");
      }
    }
  }
  function incrementNodeInspectorPort(args) {
    return args.map((arg) => {
      if (!arg.startsWith("--inspect")) {
        return arg;
      }
      let debugOption;
      let debugHost = "127.0.0.1";
      let debugPort = "9229";
      let match;
      if ((match = arg.match(/^(--inspect(-brk)?)$/)) !== null) {
        debugOption = match[1];
      } else if ((match = arg.match(/^(--inspect(-brk|-port)?)=([^:]+)$/)) !== null) {
        debugOption = match[1];
        if (/^\d+$/.test(match[3])) {
          debugPort = match[3];
        } else {
          debugHost = match[3];
        }
      } else if ((match = arg.match(/^(--inspect(-brk|-port)?)=([^:]+):(\d+)$/)) !== null) {
        debugOption = match[1];
        debugHost = match[3];
        debugPort = match[4];
      }
      if (debugOption && debugPort !== "0") {
        return `${debugOption}=${debugHost}:${parseInt(debugPort) + 1}`;
      }
      return arg;
    });
  }
  function useColor() {
    if (process2.env.NO_COLOR || process2.env.FORCE_COLOR === "0" || process2.env.FORCE_COLOR === "false")
      return false;
    if (process2.env.FORCE_COLOR || process2.env.CLICOLOR_FORCE !== undefined)
      return true;
    return;
  }
  exports.Command = Command;
  exports.useColor = useColor;
});

// .specify/scripts/ts/node_modules/commander/index.js
var exports_commander = {};
__exportCjs(exports_commander, {
  program: () => $program,
  createCommand: () => $createCommand,
  createOption: () => $createOption,
  createArgument: () => $createArgument,
  Command: () => $Command,
  Option: () => $Option,
  Argument: () => $Argument,
  Help: () => $Help,
  CommanderError: () => $CommanderError,
  InvalidArgumentError: () => $InvalidArgumentError,
  InvalidOptionArgumentError: () => $InvalidOptionArgumentError
}, {
  program: (value) => $program = value,
  createCommand: (value) => $createCommand = value,
  createOption: (value) => $createOption = value,
  createArgument: (value) => $createArgument = value,
  Command: (value) => $Command = value,
  Option: (value) => $Option = value,
  Argument: (value) => $Argument = value,
  Help: (value) => $Help = value,
  CommanderError: (value) => $CommanderError = value,
  InvalidArgumentError: (value) => $InvalidArgumentError = value,
  InvalidOptionArgumentError: (value) => $InvalidOptionArgumentError = value
});

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
import { existsSync as existsSync2, readFileSync as readFileSync2, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute as isAbsolute2, join as join2, relative as relative2, resolve as resolve2, sep } from "node:path";

// .specify/scripts/ts/node_modules/commander/index.js
var { Argument } = require_argument();
var { Command } = require_command();
var { CommanderError, InvalidArgumentError } = require_error();
var { Help } = require_help();
var { Option } = require_option();
var $program = new Command;
var $createCommand = (name) => new Command(name);
var $createOption = (flags, description) => new Option(flags, description);
var $createArgument = (name, description) => new Argument(name, description);
var $Command = Command;
var $Option = Option;
var $Argument = Argument;
var $Help = Help;
var $CommanderError = CommanderError;
var $InvalidArgumentError = InvalidArgumentError;
var $InvalidOptionArgumentError = InvalidArgumentError;

// .specify/scripts/ts/node_modules/commander/esm.mjs
var {
  program,
  createCommand,
  createArgument,
  createOption,
  CommanderError: CommanderError2,
  InvalidArgumentError: InvalidArgumentError2,
  InvalidOptionArgumentError,
  Command: Command2,
  Argument: Argument2,
  Option: Option2,
  Help: Help2
} = exports_commander;

// .specify/scripts/ts/src/utils/agent-output.ts
function formatAgentJson(value) {
  return `${JSON.stringify(value)}
`;
}
function writeAgentJson(value) {
  process.stdout.write(formatAgentJson(value));
}

// .specify/scripts/ts/src/utils/delegate-routing.ts
import { existsSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";

// .specify/scripts/ts/src/utils/delegate-routing-proposal.ts
class RoutingProposalError extends Error {
  constructor(message) {
    super(message);
    this.name = "RoutingProposalError";
  }
}
function normalizePlainToken(value, label) {
  if (typeof value !== "string") {
    throw new RoutingProposalError(`${label} must be a string`);
  }
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) {
    throw new RoutingProposalError(`${label} must be a single non-empty line`);
  }
  return trimmed;
}
function normalizeSkillName(value) {
  const trimmed = normalizePlainToken(value, "skill");
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (!/^\/[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(withSlash)) {
    throw new RoutingProposalError(`invalid skill name: ${trimmed}`);
  }
  return withSlash;
}
function normalizeAgentName(value) {
  const trimmed = normalizePlainToken(value, "agent");
  if (!/^@[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(trimmed)) {
    throw new RoutingProposalError(`invalid agent name: ${trimmed}`);
  }
  return trimmed;
}
function normalizeDelegate(value) {
  const trimmed = normalizePlainToken(value, "delegate");
  return trimmed.startsWith("@") ? normalizeAgentName(trimmed) : normalizeSkillName(trimmed);
}

// .specify/scripts/ts/src/utils/delegate-routing.ts
var ROUTING_RELATIVE_PATH = ["custom-workflow", "delegate-routing.md"];
class DelegateRoutingError extends Error {
  constructor(message) {
    super(message);
    this.name = "DelegateRoutingError";
  }
}
function resolveDelegateRoutingPath(projectRoot) {
  const root = resolve(projectRoot);
  const configPath = join(root, ".specify", ".specify.json");
  if (!existsSync(configPath)) {
    throw new Error(`Missing config: ${configPath}`);
  }
  const { config, error } = parseConfig(configPath);
  if (error || !config) {
    throw new Error(error ?? `Unable to parse config: ${configPath}`);
  }
  const docsPath = config.docs?.path ?? ".specify/configurations";
  const docsRoot = isAbsolute(docsPath) ? resolve(docsPath) : resolve(root, docsPath);
  const rel = relative(root, docsRoot);
  if (rel.startsWith("..") || isAbsolute(rel)) {
    throw new DelegateRoutingError(`docs.path must resolve inside project root: ${docsPath}`);
  }
  return join(docsRoot, ...ROUTING_RELATIVE_PATH);
}
function splitMarkdown(markdown) {
  const normalized = markdown.replace(/\r\n/g, `
`);
  const trailingNewline = normalized.endsWith(`
`);
  const body = trailingNewline ? normalized.slice(0, -1) : normalized;
  const allCrlf = markdown.includes(`\r
`) && !markdown.replace(/\r\n/g, "").includes(`
`);
  return {
    lines: body.length === 0 ? [] : body.split(`
`),
    trailingNewline,
    newline: allCrlf ? `\r
` : `
`
  };
}
function isHtmlCommentLine(line) {
  return line.trimStart().startsWith("<!--");
}
function isDefaultPlaceholder(value) {
  const normalized = value.trim().toLowerCase();
  return normalized.length === 0 || normalized === "none" || normalized === "n/a" || normalized.includes("default") && normalized.includes("no special skill") || normalized.includes("default") && normalized.includes("no delegate");
}
function parseRouteDelegates(value) {
  if (isDefaultPlaceholder(value))
    return [];
  const delegates = [];
  for (const raw of value.split(",")) {
    const trimmed = raw.trim();
    if (!trimmed || isDefaultPlaceholder(trimmed))
      continue;
    try {
      const delegate = normalizeDelegate(trimmed);
      if (!delegates.includes(delegate))
        delegates.push(delegate);
    } catch {
      if (!delegates.includes(trimmed))
        delegates.push(trimmed);
    }
  }
  return delegates;
}
function parseDelegateRouting(markdown) {
  const { lines, trailingNewline, newline } = splitMarkdown(markdown);
  const sections = [];
  const routes = [];
  let current;
  lines.forEach((line, lineIndex) => {
    if (!isHtmlCommentLine(line)) {
      const heading = /^##\s+(.+?)\s*$/.exec(line);
      if (heading?.[1]) {
        current = { name: heading[1].trim(), headingLine: lineIndex, routes: [] };
        sections.push(current);
        return;
      }
    }
    if (!current || isHtmlCommentLine(line))
      return;
    const route = /^\s*-\s*([^:]+?)\s*:\s*(.*?)\s*$/.exec(line);
    if (!route?.[1])
      return;
    const activeRoute = {
      section: current.name,
      domain: route[1].trim(),
      delegates: parseRouteDelegates(route[2] ?? ""),
      lineIndex,
      raw: line
    };
    current.routes.push(activeRoute);
    routes.push(activeRoute);
  });
  return { lines, trailingNewline, newline, sections, routes };
}
function routeKey(section, domain) {
  return `${section.toLowerCase()}\x00${domain.toLowerCase()}`;
}
function delegatesKey(delegates) {
  return delegates.join("\x00");
}
function findSection(document, section) {
  const wanted = section.toLowerCase();
  return document.sections.find((candidate) => candidate.name.toLowerCase() === wanted);
}
function findRoute(section, domain) {
  const wanted = domain.toLowerCase();
  return section?.routes.find((route) => route.domain.toLowerCase() === wanted);
}
function checkDelegateRouting(document) {
  const seen = new Map;
  const warnings = [];
  const errors = [];
  for (const route of document.routes) {
    const key = routeKey(route.section, route.domain);
    const previous = seen.get(key);
    if (!previous) {
      seen.set(key, route);
      continue;
    }
    if (delegatesKey(previous.delegates) === delegatesKey(route.delegates)) {
      warnings.push(`Duplicate route '${route.domain}' in '${route.section}' has identical delegates.`);
    } else {
      errors.push(`Conflicting route '${route.domain}' in '${route.section}' has multiple delegate lists.`);
    }
  }
  return { warnings, errors };
}

// .specify/scripts/ts/src/utils/phase-delegates.ts
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { posix } from "node:path";
var ROUTING_DOMAIN_KEYWORDS = [
  { keywords: ["test", "ut", "spec"], domains: ["test"] },
  { keywords: ["database", "schema", "migration"], domains: ["database"] },
  { keywords: ["ui", "component", "screen", "mockup"], domains: ["design", "implement"] },
  { keywords: ["api", "endpoint", "service"], domains: ["implement"] },
  { keywords: ["research", "exploration"], domains: ["research"] }
];

class PhaseDelegatesError extends Error {
  status;
  details;
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
    this.name = "PhaseDelegatesError";
  }
}
function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}
function classifyRouteFile(path) {
  try {
    const bytes = readFileSync(path);
    const markdown = bytes.toString("utf-8");
    const populated = parseDelegateRouting(markdown).routes.some((route) => route.delegates.length > 0);
    return { state: populated ? "present-populated" : "present-empty", sha: sha256(bytes), bytes, markdown };
  } catch (error) {
    if (error.code === "ENOENT") {
      try {
        lstatSync(path);
      } catch (statError) {
        if (statError.code === "ENOENT")
          return { state: "missing", sha: null };
      }
    }
    return { state: "unreadable", sha: null, error: error instanceof Error ? error.message : String(error) };
  }
}
function detectDomains(title, overview = "", paths = []) {
  const text = [title, overview, ...paths].join(`
`);
  const domains = [];
  for (const row of ROUTING_DOMAIN_KEYWORDS) {
    if (!row.keywords.some((keyword) => new RegExp(`(?:^|[^a-z0-9])${keyword}s?(?=$|[^a-z0-9])`, "i").test(text)))
      continue;
    for (const domain of row.domains)
      if (!domains.includes(domain))
        domains.push(domain);
  }
  return domains.length > 0 ? domains : ["implement"];
}
function normalizedPath(path) {
  return posix.normalize(path.replace(/\\/g, "/").replace(/^\.\//, "")).replace(/\/$/, "");
}
function resolveExpected(document, subWorkspaces, paths, domains, testMode) {
  const depthOf = (workspace) => {
    const prefix = normalizedPath(workspace.path);
    return prefix === "." ? 0 : prefix.split("/").length;
  };
  const matches = (workspace, path) => {
    const prefix = normalizedPath(workspace.path);
    const candidate = normalizedPath(path);
    return prefix === "." || candidate === prefix || candidate.startsWith(`${prefix}/`);
  };
  const matchedNames = new Set;
  const ownerNames = new Set;
  for (const path of paths) {
    const matching = subWorkspaces.filter((workspace) => matches(workspace, path));
    const deepest = Math.max(...matching.map(depthOf));
    for (const workspace of matching) {
      matchedNames.add(workspace.name.toLowerCase());
      if (depthOf(workspace) === deepest)
        ownerNames.add(workspace.name.toLowerCase());
    }
  }
  const matchedSectionNames = new Set;
  const matchedSections = document.sections.filter((section) => {
    const name = section.name.toLowerCase();
    if (!matchedNames.has(name) || matchedSectionNames.has(name))
      return false;
    matchedSectionNames.add(name);
    return true;
  });
  const global = findSection(document, "global");
  const sections = matchedSections.length > 0 ? matchedSections : [global];
  const orderedDomains = testMode === "ut_backfill" ? ["test"] : testMode === "tdd" ? ["test", ...domains] : domains;
  const delegates = [];
  for (const domain of new Set(orderedDomains)) {
    for (const section of sections) {
      const localRoute = findRoute(section, domain);
      const route = localRoute?.delegates.length || !ownerNames.has(section?.name.toLowerCase() ?? "") ? localRoute : findRoute(global, domain);
      for (const delegate of route?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
    if (matchedSectionNames.size > 0 && [...ownerNames].some((name) => !matchedSectionNames.has(name))) {
      for (const delegate of findRoute(global, domain)?.delegates ?? [])
        if (!delegates.includes(delegate))
          delegates.push(delegate);
    }
  }
  return {
    skills: delegates.filter((delegate) => !delegate.startsWith("@")),
    agents: delegates.filter((delegate) => delegate.startsWith("@"))
  };
}
function rawLines(markdown) {
  return markdown.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}
function lineText(line) {
  return line.replace(/\r?\n$/, "");
}
function scanPhaseMarkdown(lines) {
  const prose = [];
  const sections = [];
  let title;
  let current;
  let fence;
  let ambiguousFence;
  for (let i = 0;i < lines.length; i++) {
    const text = lineText(lines[i]);
    const marker = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(text);
    prose.push(false);
    if (fence) {
      if (marker && marker[2][0] === fence.character && marker[2].length >= fence.length && /^[ \t]*$/.test(marker[3])) {
        fence.closingIndentation = marker[1].length;
        if (fence.indentation > 0 && fence.closingIndentation !== fence.indentation)
          ambiguousFence ??= fence;
        fence = undefined;
      }
      continue;
    }
    if (marker && (marker[2][0] !== "`" || !marker[3].includes("`"))) {
      fence = { character: marker[2][0], length: marker[2].length, indentation: marker[1].length, line: i + 1 };
      continue;
    }
    prose[i] = true;
    if (/^# /.test(text)) {
      title ??= text.slice(2);
      if (current)
        current.end = i;
      current = undefined;
    } else if (/^## /.test(text)) {
      if (current)
        current.end = i;
      current = { start: i, end: lines.length, heading: text };
      sections.push(current);
    }
  }
  if (fence && fence.indentation > 0)
    ambiguousFence ??= fence;
  return { title: title ?? "", prose, sections, openFence: fence, ambiguousFence };
}
function delegateSections(sections) {
  const ranges = [];
  for (const section of sections) {
    if (section.heading !== "## Delegate Skills" && section.heading !== "## Delegate Agents")
      continue;
    ranges.push({ start: section.start, end: section.end, group: section.heading === "## Delegate Skills" ? "skills" : "agents" });
  }
  return ranges;
}
function bulletToken(line, group) {
  const bullet = /^\s*-\s+(.+?)\s*$/.exec(lineText(line));
  if (!bullet?.[1] || /[{}]|your-|\(default/i.test(bullet[1]))
    return;
  const prefix = group === "skills" ? "/" : "@";
  const quoted = new RegExp("`(" + prefix + "[^`\\s]+)`").exec(bullet[1]);
  const raw = new RegExp("(?:^|\\s)(" + prefix + "[^\\s`]+)").exec(bullet[1]);
  return quoted?.[1] ?? raw?.[1] ?? bullet[1];
}
function parsePhaseDelegates(markdown) {
  const lines = rawLines(markdown);
  const { prose, sections } = scanPhaseMarkdown(lines);
  const groups = { skills: [], agents: [] };
  for (const section of delegateSections(sections)) {
    for (let i = section.start + 1;i < section.end; i++) {
      if (!prose[i])
        continue;
      const token = bulletToken(lines[i], section.group);
      if (token && !groups[section.group].includes(token))
        groups[section.group].push(token);
    }
  }
  return groups;
}
function extractPhaseRoutingInput(markdown) {
  const lines = rawLines(markdown);
  const { title, prose, sections } = scanPhaseMarkdown(lines);
  const sectionBody = (heading) => {
    const section = sections.find((section) => section.heading === `## ${heading}`);
    if (!section)
      return [];
    const body = [];
    for (let i = section.start + 1;i < section.end; i++)
      if (prose[i])
        body.push(lineText(lines[i]));
    return body;
  };
  const paths = [];
  for (const line of sectionBody("Related Code Files")) {
    const quoted = [...line.matchAll(/`([^`]+)`/g)];
    const candidates = quoted.length > 0 ? quoted.map((match) => match[1]) : [/^\s*-\s+(?:(?:Create|Modify|Read|Delete)\s*:\s*)?(\S+)/i.exec(line)?.[1]].filter((value) => !!value);
    for (const candidate of candidates)
      if (!paths.includes(candidate))
        paths.push(candidate);
  }
  return { title, overview: sectionBody("Overview").join(`
`), paths };
}
function rewriteDelegateSections(markdown, expected, anchor) {
  const original = rawLines(markdown);
  const purposes = { skills: new Map, agents: new Map };
  const { sections, ambiguousFence } = scanPhaseMarkdown(original);
  const ranges = delegateSections(sections);
  const existing = { skills: [], agents: [] };
  for (const section of ranges) {
    const heading = `## Delegate ${section.group === "skills" ? "Skills" : "Agents"}`;
    const tokens = [];
    for (let i = section.start + 1;i < section.end; i++) {
      const text = lineText(original[i]);
      if (text.trim() === "")
        continue;
      if (/^\s*(?:`{3,}|~{3,})/.test(text)) {
        throw new PhaseDelegatesError("delegate_section_in_fence", `Cannot rewrite ${heading}: fence content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      const token = bulletToken(original[i], section.group);
      if (!text.startsWith("-") || !token?.startsWith(section.group === "skills" ? "/" : "@")) {
        throw new PhaseDelegatesError("delegate_section_not_clean", `Cannot rewrite ${heading}: content on line ${i + 1} is not a managed delegate bullet; clean the section manually.`);
      }
      tokens.push(token);
      if (!purposes[section.group].has(token))
        purposes[section.group].set(token, text);
    }
    existing[section.group].push({ section, tokens });
  }
  const lines = [...original];
  for (let i = ranges.length - 1;i >= 0; i--) {
    const section = ranges[i];
    lines.splice(section.start, section.end - section.start);
  }
  const newline = /\r\n|\n/.exec(markdown)?.[0] ?? `
`;
  const block = [];
  for (const group of ["skills", "agents"]) {
    if (expected[group].length === 0)
      continue;
    if (block.length > 0 && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    const previous = existing[group];
    if (previous.length === 1 && previous[0].tokens.length === expected[group].length && previous[0].tokens.every((token, index) => token === expected[group][index])) {
      const { start, end } = previous[0].section;
      block.push(...original.slice(start, end));
      continue;
    }
    block.push(`## Delegate ${group === "skills" ? "Skills" : "Agents"}${newline}`);
    for (const token of expected[group])
      block.push(`${purposes[group].get(token) ?? `- \`${token}\``}${newline}`);
    block.push(newline);
  }
  const heading = anchor === "key-insights" ? "## Key Insights" : "## Test Quality Gate";
  let anchorFence;
  if (block.length > 0) {
    const remaining = scanPhaseMarkdown(lines);
    const anchorSection = remaining.sections.find((section) => section.heading === heading);
    if (!anchorSection)
      throw new PhaseDelegatesError("anchor_missing", `Missing ${heading} delegate anchor; add the ${heading} section and rerun check.`);
    const insertAt = anchorSection.end;
    anchorFence = insertAt === lines.length ? remaining.openFence : undefined;
    if (insertAt < lines.length && !block[block.length - 1].endsWith(`
`))
      block.push(newline);
    if (insertAt > 0 && !lines[insertAt - 1].endsWith(`
`))
      block.unshift(newline);
    lines.splice(insertAt, 0, ...block);
  }
  const rewritten = lines.join("");
  if (rewritten !== markdown) {
    if (ambiguousFence) {
      const closing = ambiguousFence.closingIndentation === undefined ? "is unclosed" : `closes with ${ambiguousFence.closingIndentation} leading spaces`;
      throw new PhaseDelegatesError("fence_container_ambiguous", `Cannot change delegates: the fence on line ${ambiguousFence.line} opens with ${ambiguousFence.indentation} leading spaces and ${closing}; CommonMark list-container boundaries may differ. Align opener/closer indentation or close the fence manually, then rerun check.`);
    }
    if ((expected.skills.length > 0 || expected.agents.length > 0) && anchorFence) {
      throw new PhaseDelegatesError("anchor_in_fence", `Cannot insert delegates after ${heading}: the anchor ends inside an unclosed ${anchorFence.character.repeat(anchorFence.length)} fence.`);
    }
  }
  return rewritten;
}
function phaseSnapshotDigest(routeBytes, planBytes, configBytes, phases) {
  const hash = createHash("sha256");
  const add = (bytes) => {
    hash.update(`${bytes.length}:`).update(bytes);
  };
  hash.update(routeBytes === undefined ? "missing:" : "present:");
  if (routeBytes !== undefined)
    add(routeBytes);
  add(planBytes);
  add(configBytes);
  for (const phase of [...phases].sort((a, b) => a.path.localeCompare(b.path, "en"))) {
    add(Buffer.from(phase.path));
    add(phase.bytes);
  }
  return hash.digest("hex");
}

// .specify/scripts/ts/src/commands/util/phases-table-parser.ts
var VALID_STATUSES = new Set([
  "todo",
  "in_progress",
  "done",
  "skipped",
  "blocked",
  "cancelled"
]);
var LEGACY_STATUS_ALIASES = {
  pending: "todo",
  "in-progress": "in_progress",
  completed: "done"
};
function isEmptyCell(cell) {
  return /^[—–-]$/.test(cell);
}
function tokenizeDependencyCell(cell) {
  if (!cell || isEmptyCell(cell))
    return { values: [], issues: [] };
  const tokens = cell.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
  const values = [];
  const issues = [];
  for (const token of tokens) {
    const parsed = parseInt(token, 10);
    if (!isNaN(parsed))
      values.push(parsed);
    if (!/^\d+$/.test(token)) {
      issues.push({ token, reason: isNaN(parsed) ? "non-numeric-token" : "partial-numeric-token" });
    }
  }
  return { values, issues };
}
function isValidPath(path) {
  return /^(phases\/)?[a-z0-9-]+\.md$/.test(path);
}
function parsePhasesTable(md) {
  const lines = md.split(`
`);
  const errors = [];
  const phases = [];
  const sectionLines = [];
  for (let i = 0;i < lines.length; i++) {
    if ((lines[i] ?? "").trim() === "## Phases") {
      sectionLines.push(i + 1);
    }
  }
  if (sectionLines.length === 0) {
    errors.push({ line: 0, message: "## Phases section not found" });
    return { phases, errors };
  }
  if (sectionLines.length > 1) {
    errors.push({
      line: 0,
      message: `ambiguous: multiple ## Phases sections found (lines ${sectionLines.join(", ")})`
    });
    return { phases, errors };
  }
  const sectionLine = sectionLines[0];
  let headerLineIdx = -1;
  for (let i = sectionLine;i < lines.length; i++) {
    const trimmed = (lines[i] ?? "").trim();
    if (trimmed.startsWith("|")) {
      headerLineIdx = i;
      break;
    }
  }
  if (headerLineIdx === -1) {
    return { phases, errors };
  }
  const headerCells = splitRow(lines[headerLineIdx] ?? "");
  const expectedHeader = ["#", "File", "Status", "Blocks", "BlockedBy"];
  if (headerCells.length !== expectedHeader.length) {
    errors.push({
      line: headerLineIdx + 1,
      message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${headerCells.length}`
    });
  } else {
    for (let col = 0;col < expectedHeader.length; col++) {
      if ((headerCells[col] ?? "").trim() !== expectedHeader[col]) {
        errors.push({
          line: headerLineIdx + 1,
          message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got column ${col + 1} = '${(headerCells[col] ?? "").trim()}'`
        });
      }
    }
  }
  const separatorLineIdx = headerLineIdx + 1;
  if (separatorLineIdx >= lines.length) {
    return { phases, errors };
  }
  const sepLine = (lines[separatorLineIdx] ?? "").trim();
  if (!sepLine.startsWith("|") || !/^[\s|:-]+$/.test(sepLine)) {
    errors.push({
      line: separatorLineIdx + 1,
      message: `expected table separator row at line ${separatorLineIdx + 1}`
    });
    return { phases, errors };
  }
  let dataStart = separatorLineIdx + 1;
  for (let i = dataStart;i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#"))
      break;
    if (!trimmed.startsWith("|"))
      break;
    const lineNum = i + 1;
    const cells = splitRow(line);
    if (cells.length !== 5) {
      errors.push({
        line: lineNum,
        message: `expected 5 columns (# | File | Status | Blocks | BlockedBy), got ${cells.length}`
      });
      continue;
    }
    const numStr = (cells[0] ?? "").trim();
    const num = parseInt(numStr, 10);
    if (isNaN(num)) {
      errors.push({ line: lineNum, message: `invalid phase number '${numStr}'` });
      continue;
    }
    const fileCell = (cells[1] ?? "").trim();
    const linkMatch = fileCell.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!linkMatch) {
      errors.push({ line: lineNum, message: `File column must be a markdown link [label](path), got '${fileCell}'` });
      continue;
    }
    const fileLabel = linkMatch[1];
    const filePath = linkMatch[2];
    if (!isValidPath(filePath)) {
      errors.push({
        line: lineNum,
        message: `path '${filePath}' must be lowercase kebab-case (e.g., 'phases/phase-02-x.md')`
      });
    }
    const statusRaw = (cells[2] ?? "").trim();
    const statusNormalized = LEGACY_STATUS_ALIASES[statusRaw] ?? statusRaw;
    let status;
    if (VALID_STATUSES.has(statusNormalized)) {
      status = statusNormalized;
    } else {
      errors.push({
        line: lineNum,
        message: `unknown status '${statusRaw}' (did you mean 'done'? legacy vocab — re-run /tdk-plan option (a) để migrate)`
      });
      status = "todo";
    }
    const blocksRaw = (cells[3] ?? "").trim();
    const blocks = tokenizeDependencyCell(blocksRaw).values;
    const blockedByRaw = (cells[4] ?? "").trim();
    const blockedBy = tokenizeDependencyCell(blockedByRaw).values;
    phases.push({
      number: num,
      file: filePath,
      fileLabel,
      status,
      blocks,
      blockedBy,
      rowLineNumber: lineNum
    });
  }
  return { phases, errors };
}
function splitRow(line) {
  const parts = line.split("|");
  const inner = parts.slice(1, parts.length - 1);
  return inner.map((s) => s.trim());
}

// .specify/scripts/ts/src/commands/util/phase-frontmatter.ts
var BOM = "\uFEFF";
var FRONTMATTER_RE = /^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/;
var STATUS_VALUE_RE = /^status:[^\S\r\n]*(\S+)(?:[^\S\r\n]+#[^\r\n]*)?\s*$/m;
function splitBom(content) {
  return content.startsWith(BOM) ? { bom: BOM, body: content.slice(1) } : { bom: "", body: content };
}
function readFrontmatterBlock(content) {
  return FRONTMATTER_RE.exec(splitBom(content).body)?.[1] ?? null;
}
function readPhaseFrontmatterStatus(content, source = "phase content") {
  const fmBlock = readFrontmatterBlock(content);
  if (fmBlock === null)
    throw new Error(`no YAML frontmatter block found in ${source}`);
  const match = STATUS_VALUE_RE.exec(fmBlock);
  if (!match)
    return null;
  const status = match[1];
  if (!VALID_STATUSES.has(status))
    throw new Error(`invalid status '${status}' in ${source}`);
  return status;
}

// .specify/scripts/ts/src/commands/util/phase-frontmatter-reader.ts
function readPhaseFrontmatter(markdown) {
  const match = markdown.match(/^---\s*\n([\s\S]*?)\n---(?:\s*\n|$)/);
  if (!match)
    return { metadata: {} };
  try {
    const value = $parse(match[1] ?? "");
    if (value === null || value === undefined)
      return { metadata: {} };
    if (typeof value !== "object" || Array.isArray(value)) {
      return { metadata: {}, error: "Phase frontmatter must be a YAML mapping" };
    }
    return { metadata: value };
  } catch (error) {
    const message = error instanceof Error ? error.message.split(`
`)[0] : String(error);
    return { metadata: {}, error: `Malformed phase frontmatter: ${message}` };
  }
}

// .specify/scripts/ts/src/commands/routing/phase-delegates.ts
function writeFailure(error) {
  const payload = error instanceof PhaseDelegatesError ? { status: error.status, ...error.details, errors: [error.message] } : { status: "error", errors: [error instanceof Error ? error.message : String(error)] };
  process.stdout.write(formatAgentJson({ ok: false, ...payload }));
  process.exit(1);
}
function containedPhasePath(planDirectory, canonicalDirectory, file) {
  const path = resolve2(planDirectory, file);
  const lexical = relative2(planDirectory, path);
  if (!lexical || lexical === ".." || lexical.startsWith(`..${sep}`) || isAbsolute2(lexical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase path escapes the plan directory: ${file}`, { file });
  }
  const canonicalPath = realpathSync(path);
  const canonical = relative2(canonicalDirectory, canonicalPath);
  if (!canonical || canonical === ".." || canonical.startsWith(`..${sep}`) || isAbsolute2(canonical)) {
    throw new PhaseDelegatesError("path_outside_plan", `Phase realpath escapes the canonical plan directory: ${file}`, { file });
  }
  return { path, canonicalPath };
}
function collectSnapshot(options) {
  const projectRoot = resolve2(options.projectRoot ?? process.cwd());
  const plan = resolve2(options.plan);
  const planDirectory = dirname(plan);
  const canonicalDirectory = realpathSync(planDirectory);
  const routingFile = resolveDelegateRoutingPath(projectRoot);
  const route = classifyRouteFile(routingFile);
  if (route.state === "unreadable") {
    throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`, { routingFile, state: route.state });
  }
  const warnings = [];
  if (route.state === "missing" && existsSync2(join2(dirname(routingFile), "plan-skill-routing.md"))) {
    warnings.push("Legacy routing file detected; rename to delegate-routing.md and migrate @agent syntax");
  }
  const document = parseDelegateRouting(route.markdown ?? "");
  const routeCheck = checkDelegateRouting(document);
  warnings.push(...routeCheck.warnings);
  if (routeCheck.errors.length > 0)
    throw new PhaseDelegatesError("error", routeCheck.errors.join("; "), { routingFile });
  const configPath = join2(projectRoot, ".specify", ".specify.json");
  const configBytes = readFileSync2(configPath);
  const { config, error } = parseConfig(configPath);
  if (!config || error)
    throw new PhaseDelegatesError("error", error ?? `Cannot read config: ${configPath}`);
  const planBytes = readFileSync2(plan);
  const planMarkdown = planBytes.toString("utf-8");
  const frontmatter = readPhaseFrontmatter(planMarkdown);
  if (frontmatter.error)
    throw new PhaseDelegatesError("error", frontmatter.error);
  const rawMode = frontmatter.metadata.test_mode;
  const testMode = rawMode === "tdd" || rawMode === "ut_backfill" ? rawMode : "none";
  const parsed = parsePhasesTable(planMarkdown);
  if (parsed.errors.length > 0)
    throw new PhaseDelegatesError("error", parsed.errors.map((entry) => `Line ${entry.line}: ${entry.message}`).join("; "));
  const numbers = parsed.phases.map((row) => row.number);
  if (new Set(numbers).size !== numbers.length)
    throw new PhaseDelegatesError("error", "Duplicate phase numbers in the plan table.");
  const selectedNumbers = [...new Set(options.phase.map((value) => {
    const number = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < 0 || !numbers.includes(number)) {
      throw new PhaseDelegatesError("error", `Unknown or invalid phase selector: ${value}`);
    }
    return number;
  }))].sort((a, b) => a - b);
  const rows = parsed.phases.filter((row) => selectedNumbers.length === 0 || selectedNumbers.includes(row.number));
  const canonicalTargets = new Set;
  const phaseFiles = rows.map((row) => {
    const { path, canonicalPath } = containedPhasePath(planDirectory, canonicalDirectory, row.file);
    if (canonicalTargets.has(canonicalPath))
      throw new PhaseDelegatesError("error", `Multiple phase rows resolve to the same file: ${row.file}`);
    canonicalTargets.add(canonicalPath);
    return { row, path, canonicalPath, bytes: readFileSync2(canonicalPath) };
  });
  const snapshotDigest = phaseSnapshotDigest(route.bytes, planBytes, configBytes, phaseFiles.map((phase) => ({ path: phase.row.file, bytes: phase.bytes })));
  if (options.snapshot !== undefined && options.snapshot !== snapshotDigest) {
    throw new PhaseDelegatesError("stale", "Routing, plan, config, phase bytes or the selected phase set changed since check; rerun check and review.");
  }
  const phases = phaseFiles.map(({ row, path, canonicalPath, bytes }) => {
    const markdown = bytes.toString("utf-8");
    let frontmatterStatus;
    try {
      frontmatterStatus = readPhaseFrontmatterStatus(markdown, row.file);
    } catch (error) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status}; ${error instanceof Error ? error.message : String(error)}`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus: null
      });
    }
    if (frontmatterStatus !== row.status) {
      throw new PhaseDelegatesError("status_mismatch", `Phase ${row.number}: table status ${row.status} does not match frontmatter status ${frontmatterStatus}.`, {
        phase: row.number,
        tableStatus: row.status,
        frontmatterStatus
      });
    }
    const input = extractPhaseRoutingInput(markdown);
    const domains = detectDomains(input.title, input.overview, input.paths);
    const expected = route.state === "missing" || route.state === "present-empty" ? { skills: [], agents: [] } : resolveExpected(document, config.subWorkspaces ?? [], input.paths, domains, testMode);
    const actual = parsePhaseDelegates(markdown);
    const anchor = testMode === "none" || readPhaseFrontmatter(markdown).metadata.phase_type === "spike" ? "key-insights" : "test-quality-gate";
    let rewritten = bytes;
    let rewriteError;
    if (route.state !== "missing") {
      try {
        const encodedExpected = {
          skills: expected.skills.map((token) => Buffer.from(token).toString("latin1")),
          agents: expected.agents.map((token) => Buffer.from(token).toString("latin1"))
        };
        rewritten = Buffer.from(rewriteDelegateSections(bytes.toString("latin1"), encodedExpected, anchor), "latin1");
      } catch (error) {
        if (error instanceof PhaseDelegatesError) {
          const phaseError = new PhaseDelegatesError(error.status, `Phase ${row.number} (${row.file}): ${error.message}`, { phase: row.number, file: row.file });
          if (error.status !== "anchor_missing" && error.status !== "anchor_in_fence" && error.status !== "delegate_section_in_fence" && error.status !== "delegate_section_not_clean" && error.status !== "fence_container_ambiguous")
            throw phaseError;
          rewriteError = phaseError;
          warnings.push(`[${error.status}] ${phaseError.message}`);
        } else {
          throw error;
        }
      }
    }
    return {
      row,
      path,
      canonicalPath,
      bytes,
      rewritten,
      rewriteError,
      report: {
        number: row.number,
        file: row.file,
        path,
        status: row.status,
        eligible: row.status === "todo" && rewriteError === undefined,
        ...rewriteError ? { excludedReason: `[${rewriteError.status}] ${rewriteError.message}` } : row.status !== "todo" ? { excludedReason: `Phase status is ${row.status}; only todo phases are eligible.` } : {},
        expected,
        actual,
        domains,
        drift: rewriteError !== undefined || !rewritten.equals(bytes),
        optOut: route.state === "missing",
        anchor,
        phaseSha256: sha256(bytes)
      }
    };
  });
  return {
    phases,
    rows: parsed.phases,
    planDirectory,
    canonicalDirectory,
    payload: { ok: true, plan, routingFile, state: route.state, testMode, routeSha256: route.sha, snapshotDigest, warnings, phases: phases.map((phase) => phase.report) }
  };
}
function applySnapshot(options, snapshot) {
  const rewriteError = snapshot.phases.find((phase) => phase.row.status === "todo" && phase.rewriteError)?.rewriteError;
  if (rewriteError)
    throw rewriteError;
  if (options.phase.length > 0) {
    const excluded = snapshot.phases.filter((phase) => !phase.report.eligible).map((phase) => phase.row.number);
    if (excluded.length > 0)
      throw new PhaseDelegatesError("excluded", `Explicitly selected phases are not todo: ${excluded.join(", ")}.`, { phases: excluded });
  }
  if (options.allowInProgressPlan && options.phase.length === 0) {
    throw new PhaseDelegatesError("excluded", "--allow-in-progress-plan requires explicitly selected todo phases.");
  }
  if (!options.allowInProgressPlan && snapshot.rows.some((row) => row.status === "in_progress")) {
    throw new PhaseDelegatesError("in_progress", "The plan contains an in_progress phase; routing refresh cannot mutate it.");
  }
  const targets = snapshot.phases.filter((phase) => phase.report.eligible && phase.report.drift);
  const assertCurrent = (phase) => {
    const current = containedPhasePath(snapshot.planDirectory, snapshot.canonicalDirectory, phase.row.file);
    if (current.canonicalPath !== phase.canonicalPath || !readFileSync2(current.canonicalPath).equals(phase.bytes)) {
      throw new PhaseDelegatesError("stale", `Phase ${phase.row.number} changed before writing.`);
    }
  };
  for (const phase of targets)
    assertCurrent(phase);
  const attempted = [];
  try {
    for (const phase of targets) {
      assertCurrent(phase);
      attempted.push(phase);
      writeFileSync(phase.canonicalPath, phase.rewritten);
    }
  } catch (error) {
    const rollbackErrors = [];
    for (const phase of attempted.reverse()) {
      try {
        const target = containedPhasePath(snapshot.canonicalDirectory, snapshot.canonicalDirectory, relative2(snapshot.canonicalDirectory, phase.canonicalPath));
        if (target.canonicalPath !== phase.canonicalPath)
          throw new Error(`Rollback target changed: ${phase.row.file}`);
        if (!readFileSync2(target.canonicalPath).equals(phase.bytes))
          writeFileSync(target.canonicalPath, phase.bytes);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError instanceof Error ? rollbackError.message : String(rollbackError));
      }
    }
    if (rollbackErrors.length > 0)
      throw new PhaseDelegatesError("rollback_failed", `Phase write failed and rollback could not restore all bytes: ${rollbackErrors.join("; ")}`, { cause: error instanceof Error ? error.message : String(error) });
    if (error instanceof PhaseDelegatesError)
      throw error;
    throw new PhaseDelegatesError("write_failed", `Phase write failed; original phase bytes restored: ${error instanceof Error ? error.message : String(error)}`);
  }
  return targets.map((phase) => phase.row.number);
}
function executePhaseDelegates(action, options) {
  if (action === "apply" && options.snapshot === undefined) {
    throw new PhaseDelegatesError("stale", "Apply requires the snapshotDigest from a matching check.");
  }
  const snapshot = collectSnapshot(options);
  const changedPhases = action === "apply" ? applySnapshot(options, snapshot) : [];
  return { ...snapshot.payload, status: action === "check" ? "checked" : "applied", ...action === "apply" ? { changedPhases } : {} };
}
function createPhaseDelegatesCommand() {
  const command = new Command2("phase-delegates").description("Check and approval-bound refresh of phase delegate sections");
  command.command("domains").description("Detect the ordered routing domains from purpose and trigger text").requiredOption("--text <text>", "purpose and trigger text").action((options) => writeAgentJson({ ok: true, domains: detectDomains(options.text) }));
  command.command("resolve").description("Resolve routed delegates for an explicit domain and paths; the domain is never injected into phases (used by /tdk-review)").option("--project-root <root>", "project root", process.cwd()).requiredOption("--domain <domain>", "routing domain, e.g. review").requiredOption("--path <paths...>", "workspace-relative paths that select sub-workspace sections").action((options) => {
    try {
      const projectRoot = resolve2(options.projectRoot);
      const route = classifyRouteFile(resolveDelegateRoutingPath(projectRoot));
      if (route.state === "unreadable")
        throw new PhaseDelegatesError("unreadable", `Cannot read routing file: ${route.error}`);
      const { config, error } = parseConfig(join2(projectRoot, ".specify", ".specify.json"));
      if (!config || error)
        throw new PhaseDelegatesError("error", error ?? "Cannot read config");
      const delegates = resolveExpected(parseDelegateRouting(route.markdown ?? ""), config.subWorkspaces ?? [], options.path, [options.domain], "none");
      writeAgentJson({ ok: true, domain: options.domain, state: route.state, ...delegates });
    } catch (error) {
      writeFailure(error);
    }
  });
  for (const action of ["check", "apply"]) {
    const operation = command.command(action).description(action === "check" ? "Preview phase delegates and snapshot the selected phase set" : "Apply an approved snapshot to eligible phase files").option("--project-root <root>", "project root", process.cwd()).requiredOption("--plan <path>", "plan.md path").option("--phase <number>", "phase to report; repeat to select the approval scope", (value, previous) => {
      previous.push(value);
      return previous;
    }, []);
    if (action === "apply")
      operation.requiredOption("--snapshot <digest>", "snapshotDigest from the matching check").option("--allow-in-progress-plan", "allow owned, explicitly selected todo phases in an active plan", false);
    operation.action((options) => {
      try {
        writeAgentJson(executePhaseDelegates(action, options));
      } catch (error) {
        writeFailure(error);
      }
    });
  }
  return command;
}
if (__require.main == __require.module)
  createPhaseDelegatesCommand().parse();
export {
  createPhaseDelegatesCommand,
  executePhaseDelegates
};
