/* Every color family used to draw clients and the studio. */
(function (Brow) {
  'use strict';

  Brow.palette = {
    skins: [
      { name: 'Porcelain', base: '#fbe0d2', shade: '#dfa593', deep: '#b0705f', light: '#fff4ec', blush: '#f29a94', lip: '#d9777b' },
      { name: 'Peach', base: '#f6cfb4', shade: '#d69a7c', deep: '#a5664c', light: '#ffeadb', blush: '#ec8c7c', lip: '#cf6c69' },
      { name: 'Honey', base: '#e8b48c', shade: '#c08057', deep: '#8c5232', light: '#fbd8b6', blush: '#dd7a5f', lip: '#bb5c55' },
      { name: 'Caramel', base: '#cf9467', shade: '#a2653f', deep: '#6f3f25', light: '#ecbb90', blush: '#c7644a', lip: '#a64c48' },
      { name: 'Chestnut', base: '#a66b45', shade: '#7b472b', deep: '#4f2a19', light: '#cc9469', blush: '#ab4c3a', lip: '#8f3d40' },
      { name: 'Cocoa', base: '#7d4b32', shade: '#57301f', deep: '#351a11', light: '#a97355', blush: '#8f3b30', lip: '#7d3239' }
    ],

    // back = shadowed hair, base = main, light = sheen, brow = colors of single brow hairs
    hairs: [
      { name: 'Espresso', back: '#23161a', base: '#3a2527', light: '#6d4a44', brow: ['#2a1a1b', '#36231f', '#452e28', '#5a3f36'] },
      { name: 'Chestnut', back: '#4a2a1e', base: '#6f412b', light: '#a86c48', brow: ['#3e261b', '#4e3123', '#61402e', '#7a543e'] },
      { name: 'Honey blonde', back: '#a5743f', base: '#d2a05e', light: '#f3d195', brow: ['#73502f', '#85603a', '#987248', '#ae885b'] },
      { name: 'Copper', back: '#7d351c', base: '#b4552d', light: '#e58d55', brow: ['#6b3520', '#7e4228', '#955233', '#ad6845'] },
      { name: 'Midnight', back: '#14131c', base: '#262430', light: '#565268', brow: ['#17151b', '#211e25', '#2e2a31', '#413b43'] }
    ],

    irises: [
      { rim: '#3d2115', base: '#7a4a2b', light: '#bd8350' },
      { rim: '#2f3d22', base: '#6c8149', light: '#b5bd7c' },
      { rim: '#243c54', base: '#5c8bae', light: '#abd0e2' },
      { rim: '#1e120e', base: '#432a20', light: '#7c5440' },
      { rim: '#4a3416', base: '#a3782f', light: '#dcb866' }
    ],

    bands: [
      { base: '#f3b9b6', shade: '#d98e90', light: '#ffdeda' },
      { base: '#fbeedd', shade: '#dcc1a2', light: '#fffaf1' },
      { base: '#e3bd78', shade: '#ba8e47', light: '#f8e0ae' },
      { base: '#c9cfb4', shade: '#9ca583', light: '#e7ebd6' }
    ],

    gold: { base: '#d9ae68', shade: '#ab7d3b', light: '#f9e3b4' }
  };
})(window.Brow = window.Brow || {});
