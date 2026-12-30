/* Lesson content. Step types:
   stars  move one piece to every star; nobody replies
   find   play one of `ok` (SAN), or any checkmate when ok is 'mate', or any legal move when 'any'
   show   look at the board, then go on
   line   play an opening; notes are keyed by the number of half-moves played
   play   finish the game against the coach; goal is 'mate' or 'promote'
   Every position and answer is checked by tests/check.js. */
(function (root) {
'use strict';
const L = (id, ch, title, note, icon, free, steps) => ({ id, ch, title, note, icon, free, steps });
const LESSONS = [
  /* ---- pieces ---- */
  L('rook', 'Pieces', 'The rook', 'Straight lines, as far as it likes', 'R', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', stars: ['a6', 'f6', 'f2'], say: 'A rook moves <b>up, down, left or right</b>, as far as it likes. Tap the rook, then collect the stars.' },
    { t: 'stars', fen: '8/8/3p4/8/8/3R2P1/8/8 w - - 0 1', stars: ['d6', 'g6', 'g4'], say: "It can't jump. Your own pawn on g3 is in the way on the right, but you can <b>take</b> my pawn on d6 by landing on it." }]),
  L('bishop', 'Pieces', 'The bishop', 'Diagonals, always on one colour', 'B', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', stars: ['h6', 'f8', 'b4'], say: 'A bishop moves <b>diagonally</b>, as far as it likes. It stays on the colour it started on.' },
    { t: 'stars', fen: '8/6p1/8/8/3B4/8/1P6/8 w - - 0 1', stars: ['g7', 'f8', 'a3'], say: 'My pawn on g7 is on your diagonal. Take it, then pick up the other stars.' }]),
  L('queen', 'Pieces', 'The queen', 'Rook and bishop in one', 'Q', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/8/3Q4 w - - 0 1', stars: ['d7', 'h3', 'a3'], say: 'The queen moves in <b>any straight line or diagonal</b>. She is your strongest piece, so keep her safe.' },
    { t: 'stars', fen: '8/1p4p1/8/8/8/8/6Q1/8 w - - 0 1', stars: ['g7', 'b7', 'b1'], say: 'Two of my pawns are in reach. Take both, then come home to b1.' }]),
  L('king', 'Pieces', 'The king', 'One step at a time', 'K', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/8/4K3 w - - 0 1', stars: ['e2', 'd3', 'c4'], say: 'The king moves <b>one square</b> in any direction. If he is trapped, the game is over.' },
    { t: 'find', fen: '4k3/8/8/8/8/8/3r4/4K3 w - - 0 1', ok: ['Kxd2'], say: 'The king can take pieces too, if nothing protects them. My rook on d2 has come too close.', done: 'Nothing was protecting that rook, so your king could take it safely.' },
    { t: 'find', fen: '3rk3/8/8/8/8/8/8/4K3 w - - 0 1', ok: ['Ke2', 'Kf1', 'Kf2'], say: 'He may <b>never</b> step onto an attacked square. My rook covers the whole d-file. Find a safe step.', done: 'Safe. The d-file belongs to my rook, so d1 and d2 were off limits.' }]),
  L('knight', 'Pieces', 'The knight', 'The only piece that jumps', 'N', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/8/6N1 w - - 0 1', stars: ['f3', 'e5', 'f7'], say: 'A knight moves in an <b>L</b>: two squares one way, then one to the side.' },
    { t: 'stars', fen: '8/8/8/8/8/5PPP/5PPP/6NR w - - 0 1', stars: ['e2', 'f4', 'd5'], say: 'Pawns all around, but the knight <b>jumps over</b> anything. Hop out through e2.' }]),
  L('pawn', 'Pieces', 'The pawn', 'Forward to move, sideways to take', 'P', 1, [
    { t: 'stars', fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', stars: ['e4', 'e5'], say: 'A pawn moves <b>one square forward</b>. From its first square it may go two.' },
    { t: 'stars', fen: '8/8/3p4/8/4P3/8/8/8 w - - 0 1', stars: ['e5', 'd6'], say: 'Pawns take <b>diagonally</b>, one square ahead. Step up, then take my pawn.' }]),
  /* ---- rules ---- */
  L('check', 'Rules', 'Check', 'Three ways out', 'K', 1, [
    { t: 'find', fen: '4k3/8/8/4r3/8/8/8/4K3 w - - 0 1', ok: 'any', say: 'My rook attacks your king. That is <b>check</b>, and you must answer it. First way: <b>move</b> the king off the line.', done: 'Out of the line of fire.' },
    { t: 'find', fen: '4k3/8/8/4r3/8/8/1B3P2/4K3 w - - 0 1', ok: ['Bxe5'], say: 'Second way: <b>take</b> the attacker. One of your pieces can reach my rook.', done: 'The best answer of all, when you have it.' },
    { t: 'find', fen: '4k3/4r3/8/8/8/8/5P2/3QKB2 w - - 0 1', ok: ['Be2'], say: 'Third way: <b>block</b>. Put your bishop between my rook and your king.', done: 'Blocked, and your king protects the bishop. The queen could block too, but then I would take her with a rook.' }]),
  L('mate', 'Rules', 'Checkmate', 'How a game is won', 'K', 1, [
    { t: 'find', fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ok: 'mate', say: 'A check with <b>no way out</b> is checkmate, and it wins the game. My king is boxed in by its own pawns. Finish it.', done: 'No move, no block, no capture. That is checkmate.' },
    { t: 'find', fen: '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', ok: 'mate', say: 'Queen and king work together: the king protects the queen while she delivers mate.', done: "My king couldn't take the queen, because your king was guarding her." }]),
  L('stale', 'Rules', 'Stalemate', 'The draw to avoid', 'K', 1, [
    { t: 'show', fen: '7k/5Q2/8/6K1/8/8/8/8 b - - 0 1', sq: ['h8'], say: "It's my turn. My king isn't in check, but every square next to it is attacked. No legal move and no check is <b>stalemate</b>: a draw." },
    { t: 'find', fen: '7k/4Q3/6K1/8/8/8/8/8 w - - 0 1', ok: 'mate', say: 'You are winning easily. Give <b>checkmate</b>, and be careful: Qf7 would be stalemate.', done: 'A win instead of a draw. Always ask: can my opponent still move?' }]),
  L('castle', 'Rules', 'Castling', 'Tuck your king away', 'K', 1, [
    { t: 'find', fen: 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', ok: ['O-O'], say: "Once per game, king and rook can move together. The king goes <b>two squares</b> towards the rook. Castle on the short side: king to g1.", done: 'Your king is behind three pawns and the rook has joined the game.' },
    { t: 'find', fen: 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', ok: ['O-O-O'], say: 'It works on the long side too. King to c1.', done: 'The rook lands on the d-file, already aimed at the centre.' },
    { t: 'show', fen: 'r3k3/8/8/8/2b5/8/5PPP/4K2R w K - 0 1', sq: ['f1'], ar: [['c4', 'f1', 1]], say: "Not this time. The king may not castle <b>out of, through or into</b> check, and my bishop covers f1. You also can't castle if the king or that rook has moved." }]),
  L('ep', 'Rules', 'En passant', 'The odd pawn capture', 'P', 1, [
    { t: 'find', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', ok: ['exd6'], ar: [['d7', 'd5', 1]], say: 'My pawn just jumped two squares to land beside yours. You may take it <b>as if it had moved one</b>: go diagonally to d6. This only works right away.', done: 'You landed on d6 and my pawn on d5 is gone.' }]),
  L('promo', 'Rules', 'Promotion', 'A pawn that makes it', 'P', 1, [
    { t: 'find', fen: '8/4P3/8/8/8/8/k7/4K3 w - - 0 1', ok: ['e8=Q'], say: 'A pawn that reaches the last row becomes a new piece. Nearly always choose a <b>queen</b>.', done: 'From the weakest piece to the strongest in one step.' },
    { t: 'find', fen: '8/2q1P1k1/8/8/8/8/8/4K3 w - - 0 1', ok: ['e8=N'], say: 'Nearly always. Here a <b>knight</b> would attack my king and queen together.', done: 'Check, and my queen falls next. That is why the choice exists.' }]),
  /* ---- safety ---- */
  L('loose', 'Safe pieces', 'Free pieces', 'Spot what has no defender', 'N', 1, [
    { t: 'find', fen: '4k3/pp3ppp/8/3n4/8/5B2/PPP2PPP/4K3 w - - 0 1', ok: ['Bxd5'], say: 'Most beginner games are won by taking <b>unprotected</b> pieces. One of mine has no defender. Take it.', done: 'A whole knight for nothing. Look for this on every move.' },
    { t: 'find', fen: '4k3/ppp2ppp/3p4/4N3/8/8/PPP2PPP/4K3 w - - 0 1', ok: ['Nf3', 'Nd3', 'Nc4', 'Ng4'], say: 'Now the other side. My pawn attacks your knight on e5. Move it somewhere <b>safe</b>.', done: 'Safe there: none of my pieces or pawns can take it.' }]),
  L('count', 'Safe pieces', 'Count the fight', 'Attackers against defenders', 'R', 1, [
    { t: 'show', fen: '6k1/ppp2ppp/3p4/4n3/8/3B1N2/PPP2PPP/4R1K1 w - - 0 1', sq: ['e5'], ar: [['f3', 'e5'], ['e1', 'e5'], ['d6', 'e5', 1]], say: 'Before you take, count. You attack my knight <b>twice</b>, with the knight and the rook. I defend it <b>once</b>, with the pawn.' },
    { t: 'find', fen: '6k1/ppp2ppp/3p4/4n3/8/3B1N2/PPP2PPP/4R1K1 w - - 0 1', ok: ['Nxe5'], say: 'Two against one wins the fight. Start with your <b>least valuable</b> attacker.', done: 'If I take back with the pawn, your rook takes that too. You come out a pawn ahead at least.' },
    { t: 'find', fen: '4k3/ppp2ppp/3p4/4n3/8/8/PPP1RPPP/6K1 w - - 0 1', ok: ['f4'], say: 'One against one, so taking with the rook would lose it. My knight is pinned to the king, though. Attack it again with a <b>pawn</b>.', done: "The knight can't run away without exposing my king." }]),
  /* ---- tactics ---- */
  L('fork', 'Tactics', 'Forks', 'Attack two pieces at once', 'N', 1, [
    { t: 'find', fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w - - 0 1', ok: ['Nxc7+'], say: 'One knight move attacks my king <b>and</b> my rook. Can you find it?', done: "I have to save the king, so you take the rook next." },
    { t: 'find', fen: '4k3/ppp2ppp/8/2n1n3/8/8/PPPP1PPP/4K3 w - - 0 1', ok: ['d4'], say: 'Pawns fork too. Push one so it attacks <b>both</b> my knights.', done: 'A pawn worth one attacks two pieces worth three each.' },
    { t: 'find', fen: '4k3/p4ppr/7p/8/3Q4/8/PP3PPP/4K3 w - - 0 1', ok: ['Qe4+'], say: 'The queen is the best forker of all. Find a check that also attacks my rook on the <b>diagonal</b>.', done: 'Check down the e-file, and the rook on h7 is hit along the diagonal. A rook can\'t hit back that way.' }]),
  L('pin', 'Tactics', 'Pins', 'Freeze a piece in front of its king', 'B', 0, [
    { t: 'find', fen: '4k3/ppp2ppp/8/4n3/8/8/PPP2PPP/3R2K1 w - - 0 1', ok: ['Re1'], say: 'My knight stands in front of my king. Put your rook on the same line, and the knight <b>cannot move</b>.', done: 'Pinned. Moving it would expose the king, which is illegal.' },
    { t: 'find', fen: '4k3/ppp3pp/5p2/4n3/8/8/PPP2PPP/4R1K1 w - - 0 1', ok: ['f4'], say: 'A pinned piece is a sitting target. Attack it with something <b>cheap</b>.', done: 'The knight is lost: it is pinned, and a pawn is about to take it.' }]),
  L('skewer', 'Tactics', 'Skewers', 'Chase one, win the one behind', 'R', 0, [
    { t: 'find', fen: '3q4/8/8/3k4/8/8/6K1/R7 w - - 0 1', ok: ['Rd1+'], say: 'A skewer is a pin turned round: the <b>valuable</b> piece is in front. Check my king so that he has to step aside.', done: 'The king moves, and the queen behind him is yours.' }]),
  L('discover', 'Tactics', 'Discovered attacks', 'Move one piece, unleash another', 'B', 0, [
    { t: 'find', fen: 'r4rk1/ppp2ppp/8/8/3q4/3B4/PPP2PPP/3R2K1 w - - 0 1', ok: ['Bxh7+'], say: 'Your bishop blocks your own rook. Move it <b>with check</b>, and the rook attacks my queen while I deal with the king.', done: 'I must answer the check, so the rook takes my queen.' }]),
  L('guard', 'Tactics', 'Remove the guard', 'Take the defender first', 'B', 0, [
    { t: 'show', fen: '4k3/pp3ppp/5n2/3b2B1/8/8/PP3PPP/3R2K1 w - - 0 1', sq: ['d5', 'f6'], ar: [['f6', 'd5', 1]], say: 'Your rook looks at my bishop on d5, but my knight on f6 is <b>guarding</b> it.' },
    { t: 'find', fen: '4k3/pp3ppp/5n2/3b2B1/8/8/PP3PPP/3R2K1 w - - 0 1', ok: ['Bxf6'], say: 'So take the guard first.', done: 'I can take back or save the bishop, but not both.' }]),
  /* ---- checkmates ---- */
  L('back', 'Checkmates', 'The back rank', 'When the king is boxed in', 'R', 1, [
    { t: 'find', fen: '3r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1', ok: 'mate', say: 'My rook guards the back row, but you have <b>two</b> pieces on that file. Break through.', done: 'The pawns that protect the king became its cage.' },
    { t: 'find', fen: '6k1/5ppp/8/8/8/8/r4PPP/3R2K1 b - - 0 1', ok: ['h6', 'g6', 'f6', 'h5', 'g5', 'f5', 'Kf8', 'Ra8'], say: 'Now you have Black, and I threaten the same mate on d8. Make a <b>way out</b> for your king, or cover the back row.', done: 'Mate on d8 is no longer possible. One small pawn move often saves the game.' }]),
  L('ladder', 'Checkmates', 'The ladder', 'Two rooks, one king', 'R', 0, [
    { t: 'show', fen: '8/8/8/4k3/8/8/8/RR4K1 w - - 0 1', ar: [['a1', 'a4'], ['b1', 'b5']], say: 'Two rooks push a king to the edge like climbing a ladder. One rook <b>guards a row</b>, the other gives <b>check</b> on the next. If I attack a rook, slide it far away along its row.' },
    { t: 'play', fen: '8/8/8/4k3/8/8/8/RR4K1 w - - 0 1', goal: 'mate', say: 'Your turn. Start with Ra4 to cut me off, then climb.' }]),
  L('qmate', 'Checkmates', 'King and queen', 'The mate you will use most', 'Q', 0, [
    { t: 'show', fen: '8/8/8/3k4/8/4Q3/8/4K3 w - - 0 1', say: 'Use the queen to make my box <b>smaller</b>, bring your king up to help, and mate at the edge. Watch for stalemate when I have few squares left.' },
    { t: 'play', fen: '8/8/8/3k4/8/4Q3/8/4K3 w - - 0 1', goal: 'mate', say: 'Shrink the box. A good trick: put your queen a knight\'s move from my king.' }]),
  L('smother', 'Checkmates', 'Smothered mate', 'The knight\'s finest hour', 'N', 0, [
    { t: 'find', fen: '6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', ok: 'mate', say: 'My king is surrounded by his <b>own</b> pieces. Only a knight can reach him.', done: 'Every escape square was taken by my own side.' }]),
  L('scholar', 'Checkmates', 'The four-move mate', 'Give it, and stop it', 'Q', 0, [
    { t: 'find', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ok: 'mate', say: 'Queen and bishop both aim at <b>f7</b>, the weakest point near my king.', done: 'The bishop protects the queen, so my king cannot take her.' },
    { t: 'find', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ok: ['g6', 'Qe7', 'Qf6'], say: 'Now stop it. You have Black, and I threaten Qxf7 mate. <b>Block</b> the queen or <b>protect</b> f7.', done: 'The threat is over, and my queen is out early where you can chase it.' }]),
  /* ---- openings ---- */
  L('plan', 'Openings', 'A good start', 'Centre, pieces, castle', 'P', 1, [
    { t: 'line', side: 0, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O', name: 'A good start', notes: {
      0: 'Three jobs in every opening. One: a pawn in the <b>centre</b>. Push the pawn in front of your king two squares.',
      2: 'Two: bring out your <b>pieces</b>. A knight to f3 also attacks my pawn on e5.',
      4: 'Now the bishop. From c4 it looks at f7.',
      6: 'My knight attacks e4. Protect it with a small pawn move, d3.',
      8: 'Three: get your king <b>safe</b>. Castle on the short side.',
      9: 'Centre, pieces, castle. If you only remember those three, you will start most games well.' } }]),
  L('italian', 'Openings', 'Italian Game', 'Natural moves for White', 'B', 0, [
    { t: 'line', side: 0, m: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O', notes: {
      0: 'One of the oldest openings, and still one of the best to learn. Start with e4.', 2: 'Attack my pawn on e5 with a knight.', 4: 'Bishop to c4. This makes it the Italian.',
      6: 'Play c3. It prepares a later push of the pawn to d4.', 8: 'Protect e4 with d3. Calm and solid.', 10: 'Castle.', 12: 'Next, bring a rook to e1 and your queenside knight round to g3. You know what your pieces are for.' } }]),
  L('london', 'Openings', 'London System', 'One plan for almost everything', 'B', 0, [
    { t: 'line', side: 0, m: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3', notes: {
      0: 'You can play this set-up against nearly anything. Start with d4.', 2: 'Bishop to f4, <b>before</b> your pawns shut it in.', 4: 'Now e3 supports d4.', 6: 'Knight to f3.',
      8: 'I attack d4. Support it with c3, and you have a pyramid of pawns.', 10: 'The other knight to d2, behind the pawns.', 12: 'I offer to trade bishops. Step back to g3: if I take, your h-pawn opens a line for the rook.', 13: 'Pyramid built, bishop outside it. Castle next.' } }]),
  L('caro', 'Openings', 'Caro-Kann Defence', 'Solid play for Black', 'P', 0, [
    { t: 'line', side: 1, m: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4', notes: {
      1: 'You have Black. Play c6, so you can answer in the centre with support.', 3: 'Now d5, challenging my pawn.', 5: 'Take back with the c-pawn.', 7: 'Knight to c6, attacking d4.', 9: 'Knight to f6.', 11: 'Bishop to g4, <b>outside</b> your pawns, attacking my queen.', 12: 'A strong centre and no bad pieces. Next: e6, Bd6 and castle.' } }]),
  L('sicilian', 'Openings', 'Sicilian Defence', 'A fighting reply to e4', 'P', 0, [
    { t: 'line', side: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', notes: {
      1: 'You have Black. Play c5 to fight for d4 from the side.', 3: 'Pawn to d6, which also keeps my pieces off e5.', 5: 'Trade: your side pawn for my centre pawn.', 7: 'Knight to f6 attacks e4, so I must protect it.', 9: 'The little move a6 keeps my pieces off b5.', 10: 'You have two centre pawns against my one, and an open c-file for your rook.' } }]),
  /* ---- endgames ---- */
  L('square', 'Endgames', 'Can the king catch it?', 'The square of the pawn', 'P', 0, [
    { t: 'show', fen: '8/8/8/8/P6k/8/8/7K w - - 0 1', sq: ['a4', 'e4', 'e8', 'a8'], say: 'Draw a square from the pawn to the last row: a4, e4, e8, a8. If my king can step <b>inside</b> it, he catches the pawn.' },
    { t: 'find', fen: '8/8/8/8/P6k/8/8/7K w - - 0 1', ok: ['a5'], say: "It's your move, and he is outside. Run.", done: 'The square shrinks with every step, and he never gets in.' }]),
  L('kp', 'Endgames', 'King and pawn', 'The king leads the way', 'K', 0, [
    { t: 'show', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', sq: ['d7', 'f7'], say: 'With one pawn left, your <b>king goes first</b> and the pawn follows. You need to control d7 or f7 to escort it home.' },
    { t: 'play', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', say: 'Step to one side with the king, then push the pawn through.' }])
];
root.Lessons = { LESSONS, get: id => LESSONS.find(l => l.id === id), chapters: [...new Set(LESSONS.map(l => l.ch))] };
if (typeof module !== 'undefined') module.exports = root.Lessons;
})(typeof self !== 'undefined' ? self : globalThis);
