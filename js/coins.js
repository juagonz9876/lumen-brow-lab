/* Pay and tips. Coins come only from playing. Only the shop spends them. */
(function (Brow) {
  'use strict';
  const { save } = Brow;
  const PAY = 10; // for each client
  const TIP = 2; // for each star
  const MOST = 999999; // keeps the number short enough for the card

  const total = () => save.count('coins', MOST);

  /**
   * Pays for a visit when the player taps Done. `paid` is what this visit already earned, so
   * working on only adds the difference. The turn is saved together with the coins, so
   * opening the game again brings the next client instead of the same pay twice.
   */
  function earn({ stars, hasWorked, paid, turn }) {
    const worth = hasWorked ? PAY + TIP * stars : 0;
    const added = Math.max(0, worth - paid);
    if (added) {
      save.update((data) => {
        data.coins = Math.min(MOST, total() + added);
        data.turn = Math.max(Brow.clients.savedTurn(), turn + 1);
      });
    }
    return { added, paid: paid + added, isFirst: paid === 0, tip: TIP * stars, pay: PAY, total: total() };
  }

  Brow.coins = { earn, total };
})(window.Brow = window.Brow || {});
