// Croix d'arrêt commune aux mini-jeux (Scrooble, 7 familles, morpion) : en haut à droite du panneau,
// question « Arrêter la partie ? » Oui / Non, puis abandon. quitFlow et quitResult sont purs (testés sous Node).

export const QUIT_ASK = 'Arrêter la partie ?';

/**
 * Résultat d'une partie arrêtée avant la fin : pas de vainqueur ; les tours déjà joués restent comptés.
 * quit : arrêtée par la croix (sinon fermée de l'extérieur : client, éclaircie, 21 h).
 */
export const quitResult = (turns, quit = true) => ({ finished: false, quit, turns, winner: null, camilleWon: false });

/**
 * Enchaînement de la croix : cross() ouvre la question (sauf partie déjà arrêtée), answer(oui) la ferme ;
 * « Oui » appelle onQuit une seule fois.
 */
export function quitFlow(onQuit) {
  let asking = false, done = false;
  return {
    cross() { if (done) return false; asking = true; return true; },
    answer(yes) {
      if (!asking || done) return false;
      asking = false;
      if (yes) { done = true; onQuit(); }
      return !!yes;
    },
    get asking() { return asking; },
    get done() { return done; },
  };
}

/** Ajoute la croix au panneau ; onQuit() est appelé après « Oui ». La question se ferme avec le panneau. */
export function addQuitCross(panel, onQuit) {
  const doc = panel.ownerDocument;
  const flow = quitFlow(onQuit);
  const x = doc.createElement('button');
  x.type = 'button';
  x.className = 'mini-x';
  x.setAttribute('aria-label', 'Arrêter la partie');
  x.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4L16 16M16 4L4 16"/></svg>';
  panel.appendChild(x);
  let ask = null;
  x.addEventListener('click', (e) => {
    e.stopPropagation();
    if (ask || !flow.cross()) return;
    ask = doc.createElement('div');
    ask.className = 'mini-ask';
    ask.innerHTML = `<div class="box"><p>${QUIT_ASK}</p><div class="row">`
      + '<button type="button" class="btn alt no">Non</button><button type="button" class="btn yes">Oui</button></div></div>';
    panel.appendChild(ask);
    ask.querySelector('.no').focus();
    ask.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const b = ev.target.closest('.yes, .no');
      if (!b) return;
      ask.remove(); ask = null;
      flow.answer(b.matches('.yes'));
    });
  });
  return flow;
}
