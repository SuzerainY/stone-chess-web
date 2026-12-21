import type { Color } from "chessops/types";

import { lichessProfile } from "@/content/lichess";
import type { HomeAnchorHref, Link, RichText } from "@/content/site";
import { desktopHashMb, phoneHashMb } from "@/engine/options";
import { stoneVersion } from "@/engine/pin";
import type { PromotionRole } from "@/game/moves";
import type { DrawRule } from "@/game/rules";
import type { StartProblem } from "@/game/start";
import type { DrawOfferStatus } from "@/play/draw-offer";
import type { LevelId } from "@/play/levels";
import type { Outcome, Tally } from "@/play/record";
import { unlimitedMoveMs, type ControlId } from "@/play/time-control";

export type ColorChoice = Color | "random";

export type LevelCopy = {
  readonly label: string;
  readonly note: string | undefined;
};

export type EndCopy = {
  readonly checkmate: Readonly<Record<Exclude<Outcome, "draw">, string>>;
  readonly timeout: Readonly<Record<Outcome, string>>;
  readonly resignation: string;
  readonly agreement: string;
  readonly draws: Readonly<Record<DrawRule, string>>;
};

export type PlayContent = {
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly intro: string;
  readonly home: string;
  readonly loading: string;
  readonly engineFailed: string;
  readonly colors: Readonly<Record<Color, string>>;
  readonly setup: {
    readonly colorLegend: string;
    readonly colorChoices: Readonly<Record<ColorChoice, string>>;
    readonly levelLegend: string;
    readonly levels: Readonly<Record<LevelId, LevelCopy>>;
    readonly strength: { readonly heading: string; readonly body: RichText };
    readonly controlLegend: string;
    readonly controls: Readonly<Record<ControlId, string>>;
    readonly fromPosition: string;
    readonly fenLabel: string;
    readonly fenProblems: Readonly<Record<StartProblem, string>>;
    readonly start: string;
    readonly preparing: string;
    readonly tally: (tally: Tally) => string;
    readonly noGames: string;
    readonly rated: RichText;
  };
  readonly game: {
    readonly stone: (level: string) => string;
    readonly you: string;
    readonly yourMove: string;
    readonly stoneThinking: string;
    readonly movesLabel: string;
    readonly noMoves: string;
    readonly boardLabel: (toMove: string) => string;
    readonly moveInputLabel: string;
    readonly moveInputHint: string;
    readonly moveInputSubmit: string;
    readonly illegalMove: (text: string) => string;
    readonly takeback: string;
    readonly offerDraw: string;
    readonly drawOffer: Readonly<Record<DrawOfferStatus, string>>;
    readonly resign: string;
    readonly resignConfirm: string;
    readonly resignCancel: string;
    readonly promotionLabel: string;
    readonly promotionRoles: Readonly<Record<PromotionRole, string>>;
    readonly promotionCancel: string;
    readonly stonePlayed: (san: string) => string;
  };
  readonly result: {
    readonly heading: string;
    readonly ends: EndCopy;
    readonly tally: (level: string, tally: Tally) => string;
    readonly copyPgn: string;
    readonly copied: string;
    readonly copyFailed: string;
    readonly lichessAnalysis: string;
    readonly newGame: string;
  };
  readonly pgn: {
    readonly event: (level: string, nodes: number | undefined) => string;
    readonly stoneName: (version: string) => string;
    readonly visitorName: string;
    readonly takenBack: string;
  };
};

const homeDownloadHref: HomeAnchorHref = "/#download";

export const downloadFromPlay: Link<HomeAnchorHref> = { label: "download the latest release", href: homeDownloadHref };

const unlimitedSeconds = unlimitedMoveMs / 1_000;

export const playContent: PlayContent = {
  title: "Play Stone",
  description: "Play Stone Chess in your browser at three strengths, with no account and nothing to install.",
  heading: "Play Stone",
  intro:
    "Stone runs in your browser, so your games stay on this device unless you copy or share them. There are no hints: analysis is one click away once the game ends.",
  home: "Stone Chess home",
  loading: "Loading Stone…",
  engineFailed: "Stone stopped unexpectedly in this browser. Start a new game to restart it.",
  colors: { white: "White", black: "Black" },
  setup: {
    colorLegend: "Your colour",
    colorChoices: { white: "White", black: "Black", random: "Random" },
    levelLegend: "Stone's strength",
    levels: {
      club: { label: "Club", note: undefined },
      strongClub: { label: "Strong club", note: undefined },
      full: { label: "Full strength in your browser", note: "slower than the download; depends on your device" },
    },
    strength: {
      heading: "How strong is Stone here?",
      body: [
        "To face Stone at full speed, ",
        downloadFromPlay,
        " or challenge ",
        { label: "StoneChessGo on Lichess", href: lichessProfile.href },
        `. The browser runs ${stoneVersion}, the same release as the download, ` +
          "and, after its first move, plays the same moves as the download would " +
          "with the same settings and the same amount of search. " +
          "It searches about a third as fast on a desktop, and slower on a phone, " +
          `with one thread and a ${desktopHashMb} MB hash (${phoneHashMb} MB on phones). ` +
          `Full strength thinks ${unlimitedSeconds} seconds a move with no clock, and manages its own time with one. ` +
          "Club and Strong club stop at a fixed amount of search, so they play the same on any device. " +
          "Every level picks its first move at random from a short list that Stone proposes and Stockfish vets: " +
            "within 0.15 pawns of Stockfish's best move for Full strength, " +
            "and within 0.4 pawns for Club and Strong club, " +
            "which costs a little strength. After that, each level plays its own moves.",
      ],
    },
    controlLegend: "Clock",
    controls: { "3+2": "3+2", "5+3": "5+3", "10+5": "10+5", "15+10": "15+10", unlimited: "Unlimited" },
    fromPosition: "Play from a position",
    fenLabel: "FEN",
    fenProblems: {
      format: "That is not a FEN. Paste all six fields, starting with the pieces.",
      illegal: "That position isn't legal: check the kings, the pawns and whose move it is.",
      chess960: "Chess960 castling isn't supported yet.",
      gameOver: "That game is already over.",
    },
    start: "Play",
    preparing: "Loading Stone…",
    tally: (tally) => `${tally.win} won · ${tally.draw} drawn · ${tally.loss} lost`,
    noGames: "No games yet",
    rated: ["Want rated games? Challenge ", { label: "StoneChessGo on Lichess", href: lichessProfile.href }, "."],
  },
  game: {
    stone: (level) => `Stone · ${level}`,
    you: "You",
    yourMove: "Your move",
    stoneThinking: "Stone is thinking",
    movesLabel: "Moves",
    noMoves: "No moves yet",
    boardLabel: (toMove) => `Board, ${toMove} to move. The move list below is the full record.`,
    moveInputLabel: "Type a move",
    moveInputHint: "For example Nf3, O-O, e8=Q or g1f3",
    moveInputSubmit: "Move",
    illegalMove: (text) => `${text} is not a legal move here.`,
    takeback: "Take back",
    offerDraw: "Offer draw",
    drawOffer: { none: "", considering: "Stone is considering your draw offer.", declined: "Stone declined the draw." },
    resign: "Resign",
    resignConfirm: "Resign this game",
    resignCancel: "Keep playing",
    promotionLabel: "Promote to",
    promotionRoles: { queen: "Queen", rook: "Rook", bishop: "Bishop", knight: "Knight" },
    promotionCancel: "Cancel",
    stonePlayed: (san) => `Stone played ${san}.`,
  },
  result: {
    heading: "Game over",
    ends: {
      checkmate: { win: "You won by checkmate", loss: "Stone won by checkmate" },
      timeout: {
        win: "You won on time",
        loss: "Stone won on time",
        draw: "Draw: time ran out, but the other side had no way to checkmate",
      },
      resignation: "You resigned",
      agreement: "Draw agreed",
      draws: {
        stalemate: "Draw by stalemate",
        insufficientMaterial: "Draw: neither side can checkmate",
        fiftyMoves: "Draw by the 50-move rule",
        threefold: "Draw by threefold repetition",
      },
    },
    tally: (level, tally) => `Your record against ${level}: ${tally.win} won, ${tally.draw} drawn, ${tally.loss} lost.`,
    copyPgn: "Copy PGN",
    copied: "PGN copied",
    copyFailed: "Couldn't copy. Your browser blocked the clipboard.",
    lichessAnalysis: "Open in Lichess analysis",
    newGame: "New game",
  },
  pgn: {
    event: (level, nodes) =>
      nodes === undefined ? `Play Stone: ${level}` : `Play Stone: ${level} (${nodes.toLocaleString("en-GB")} nodes)`,
    stoneName: (version) => `Stone ${version} (browser)`,
    visitorName: "Anonymous",
    takenBack: "Taken back",
  },
};
