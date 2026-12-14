import type { ExternalLink, RichText } from "@/content/site";
import type { Color, Speed } from "@/lichess/game";
import type { PromotionRole, Square } from "@/lichess/position";
import type { ShownPerf } from "@/lichess/profile";
import type { ResultCopy, ResultWording, Wording } from "@/lichess/result";
import type { Presence } from "@/lichess/watch";

export type SpokenPlayers = {
  readonly bot: string;
  readonly botColor: string;
  readonly botRating: string;
  readonly opponent: string;
  readonly opponentRating: string;
};

export type SpokenGame = {
  readonly bot: string;
  readonly rated: string;
  readonly speed: string;
  readonly timeControl: string | undefined;
  readonly botColor: string;
  readonly opponent: string;
};

export type SpeechCopy = {
  readonly liveGame: string;
  readonly liveGameDelayed: string;
  readonly finishedGame: string;
  readonly rating: (rating: number) => string;
  readonly provisional: string;
  readonly unrated: string;
  readonly players: (players: SpokenPlayers) => string;
  readonly lastMove: (from: Square, to: Square, promotion: string) => string;
  readonly promotion: (role: PromotionRole) => string;
  readonly startingPosition: string;
  readonly toMove: (color: string) => string;
  readonly clocks: (bot: string, botClock: string, opponent: string, opponentClock: string) => string;
  readonly playing: (game: SpokenGame) => string;
  readonly gameOver: (sentence: string) => string;
};

export type LichessContent = {
  readonly username: string;
  readonly stats: {
    readonly perfLabels: Readonly<Record<ShownPerf, string>>;
    readonly provisional: string;
    readonly noRating: string;
    readonly caption: string;
    readonly unavailable: RichText;
  };
  readonly presence: Readonly<Record<Presence, string>>;
  readonly live: {
    readonly heading: ExternalLink;
    readonly liveLabel: string;
    readonly lastGameLabel: string;
    readonly idle: string;
    readonly recentGames: ExternalLink;
    readonly playingNow: string;
    readonly watchLive: string;
    readonly replay: string;
    readonly challenge: ExternalLink;
    readonly offline: string;
    readonly challengeTerms: string;
    readonly columns: Readonly<Record<"player" | "rating" | "material" | "clock", string>>;
    readonly playersCaption: string;
    readonly provisionalRating: string;
    readonly clockNote: string;
    readonly behindLive: string;
    readonly moveToPlay: (move: number, color: string) => string;
    readonly startingPosition: string;
    readonly finalPosition: (move: number) => string;
    readonly played: (date: string) => string;
    readonly speeds: Readonly<Record<Speed, string>>;
    readonly rated: string;
    readonly casual: string;
    readonly colors: Readonly<Record<Color, string>>;
    readonly results: ResultCopy;
    readonly speech: SpeechCopy;
  };
};

export const lichessProfile: ExternalLink = {
  label: "Lichess",
  href: "https://lichess.org/@/StoneChessGo",
};

const gameOver = "Game over";

const scored = (sentence: string): Wording => ({ sentence, scored: true });
const unscored = (sentence: string): Wording => ({ sentence, scored: false });

function decisive(won: string, lost: string, drawn: Wording = unscored(gameOver)): ResultWording {
  return { won: scored(won), lost: scored(lost), drawn };
}

function drawn(sentence: string): ResultWording {
  return { won: unscored(sentence), lost: unscored(sentence), drawn: scored(sentence) };
}

function unscoredAlways(sentence: string): ResultWording {
  return { won: unscored(sentence), lost: unscored(sentence), drawn: unscored(sentence) };
}

export const lichessContent: LichessContent = {
  username: "StoneChessGo",
  stats: {
    perfLabels: { blitz: "Blitz", rapid: "Rapid" },
    provisional: "Provisional",
    noRating: "no rated games yet",
    caption: "Mostly from games against other bots, so not comparable with human or CCRL ratings.",
    unavailable: ["Lichess stats are unavailable right now. See them on ", lichessProfile, "."],
  },
  presence: { playing: "Playing now", online: "Online", offline: "Offline" },
  live: {
    heading: { label: "StoneChessGo on Lichess", href: lichessProfile.href },
    liveLabel: "Live game",
    lastGameLabel: "Last game",
    idle: "StoneChessGo is not playing right now.",
    recentGames: { label: "Recent games on Lichess", href: "https://lichess.org/@/StoneChessGo/all" },
    playingNow: "StoneChessGo is playing now.",
    watchLive: "Watch live on Lichess",
    replay: "Replay on Lichess",
    challenge: { label: "Challenge StoneChessGo on Lichess", href: "https://lichess.org/?user=StoneChessGo#friend" },
    offline: "Offline now. StoneChessGo plays in set time slots, not 24/7.",
    challengeTerms: "Takes challenges at 3–15 min + 0–10 s increment, rated or casual, standard chess only.",
    columns: { player: "Player", rating: "Rating", material: "Material", clock: "Clock" },
    playersCaption: "Players",
    provisionalRating: "provisional rating",
    clockNote: "Clocks show the time at this position.",
    behindLive: "3 half-moves behind live",
    moveToPlay: (move, color) => `Move ${move} · ${color} to move`,
    startingPosition: "Starting position",
    finalPosition: (move) => `Final position after move ${move}`,
    played: (date) => `Played ${date}`,
    speeds: {
      ultraBullet: "UltraBullet",
      bullet: "Bullet",
      blitz: "Blitz",
      rapid: "Rapid",
      classical: "Classical",
      correspondence: "Correspondence",
    },
    rated: "Rated",
    casual: "Casual",
    colors: { white: "White", black: "Black" },
    speech: {
      liveGame: "Live game.",
      liveGameDelayed: "Live game, delayed by 3 half-moves.",
      finishedGame: "Finished game.",
      rating: (rating) => `rated ${rating}`,
      provisional: "provisional rating",
      unrated: "unrated",
      players: (p) => `${p.bot}, ${p.botColor}, ${p.botRating}, against ${p.opponent}, ${p.opponentRating}.`,
      lastMove: (from, to, promotion) => `Last move ${from} to ${to}${promotion}.`,
      promotion: (role) => `, promotes to ${role}`,
      startingPosition: "Starting position.",
      toMove: (color) => `${color} to move.`,
      clocks: (bot, botClock, opponent, opponentClock) => `Clocks: ${bot} ${botClock}, ${opponent} ${opponentClock}.`,
      playing: (s) =>
        `${s.bot} is playing a ${s.rated} ${s.speed} game${s.timeControl === undefined ? "" : `, ${s.timeControl}`}, as ${s.botColor} against ${s.opponent}.`,
      gameOver: (sentence) => (sentence === gameOver ? `${gameOver}.` : `${gameOver}: ${sentence}.`),
    },
    results: {
      scores: { white: "1–0", black: "0–1", none: "½–½" },
      sentences: {
        mate: decisive("StoneChessGo won by checkmate", "StoneChessGo lost by checkmate"),
        resign: decisive("StoneChessGo won by resignation", "StoneChessGo lost by resignation"),
        outoftime: decisive(
          "StoneChessGo won on time",
          "StoneChessGo lost on time",
          scored("Draw: time ran out, but the other side had no way to checkmate"),
        ),
        timeout: decisive(
          "StoneChessGo won: its opponent left the game",
          "StoneChessGo lost: it left the game",
          scored("Draw: a player left the game"),
        ),
        stalemate: drawn("Draw by stalemate"),
        draw: drawn("Draw"),
        insufficientMaterialClaim: drawn("Draw by insufficient material"),
        cheat: unscoredAlways("Game ended by Lichess"),
        unknownFinish: decisive("StoneChessGo won", "StoneChessGo lost"),
        variantEnd: unscoredAlways(gameOver),
      },
    },
  },
};
