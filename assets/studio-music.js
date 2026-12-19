export function music(root,studio){
 const host=document.createElement('div');host.style.minWidth='0';root.append(host);const ui=host.attachShadow({mode:'open'});
 ui.innerHTML=`<style>.mx{color:#f4f7f6;font:14px/1.5 system-ui;display:grid;gap:15px;min-width:0;--line:#263530;--lime:#95fa59}.mx *{box-sizing:border-box}.mx :is(input,button,select,a){font:inherit;color:inherit;border:1px solid var(--line);background:#121b19;border-radius:10px;min-width:0;padding:10px 13px;text-decoration:none}.mx button,.mx a{cursor:pointer;font-weight:650}.mx :is(button,a):hover{border-color:#66d768}.mx button:disabled{opacity:.45;cursor:default}.mx .accent{background:linear-gradient(115deg,#a2ff53,#24e6af);color:#08130d;border:0}.mx small,.mx p{margin:0;color:#a0afa9;font-size:13px}.mx .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mx .grow{flex:1}.mx .card{background:linear-gradient(130deg,#15201d,#0b1011 75%);border:1px solid var(--line);border-radius:17px;padding:20px;display:grid;gap:14px;min-width:0}.mx .tag{font:bold 11px/1.5 monospace;color:var(--lime);letter-spacing:1.6px;text-transform:uppercase}.mx input[type=range]{accent-color:var(--lime);padding:0;flex:1}.mx strong{overflow-wrap:anywhere;font-size:18px}.mx output{font-variant-numeric:tabular-nums;min-width:41px}.mx [hidden]{display:none!important}.mx :focus-visible{outline:2px solid var(--lime)}.mx select{width:100%} .mx iframe{width:100%;border:0;border-radius:14px;background:#141b19}.mx label{display:grid;gap:6px;font-weight:600}.mx .warn{color:#ffc482}.mx button{font-size:13px}.mx .transport button{flex:1;padding:11px 6px}.mx .transport{flex-wrap:nowrap}.mx .transport .accent{flex:1.6}.mx [aria-pressed=true]{color:#a4ff70;border-color:#67b65c}.mx input[type=file]{width:100%}
.mx,.mx .card,.mx label{grid-template-columns:minmax(0,1fr)}.mx .card{padding:16px;gap:12px}.mx #local{gap:11px}.mx .row>*{min-width:0}.mx [data-track]{display:flex;flex-direction:column;max-height:210px;overflow-y:auto;gap:5px;scrollbar-color:#75cc5e #101916;padding:2px 5px 2px 2px}.mx [data-track] button{display:flex;align-items:center;gap:10px;flex:0 0 auto;min-height:40px;line-height:1.4;padding:9px 11px;white-space:normal;overflow-wrap:anywhere;overflow:visible}.mx [data-track] button:before{content:attr(data-number);font:12px monospace;color:#92a59e;min-width:19px;text-align:center}.mx [data-track] button[aria-pressed=true]{background:#1b3225;border-color:#61b355}.mx [data-track] button[aria-pressed=true]:before{color:#a4ff70}.mx .tools button{padding:8px 12px}.mx #editbox{background:#0a1110;border:1px solid #33483f;border-radius:12px;padding:12px;display:grid;gap:10px;grid-template-columns:minmax(0,1fr)}.mx #choices{overflow:auto;max-height:220px;scrollbar-color:#75cc5e #101916}.mx #choices label{display:flex;align-items:center;min-height:38px;font-size:13px;border-bottom:1px solid #23302c;cursor:pointer;overflow-wrap:anywhere}.mx #choices input{accent-color:#94fa65;flex:none;width:16px;height:16px}.mx #choices small{display:block;margin:10px 0 3px;color:#a0f886}.mx #remove{color:#ffaca4}.mx #notice{color:#a0e996;overflow-wrap:anywhere}.mx :is(#notice,#err):empty{display:none}.mx .tools{gap:6px}.mx .tools small{margin-left:auto}.mx #lists{min-height:43px}.mx .transport button{min-height:40px}.mx button{touch-action:manipulation}@media(max-width:430px){.mx .card{padding:10px}.mx .transport{gap:4px}.mx .transport button{padding:8px 2px;font-size:12px}.mx .tools button{padding:7px 9px}}
</style>
 <div class="mx"><section class="card"><div class="row"><span class="tag grow">♫ Music player</span><small id="mode">Music library</small></div>
 <select aria-label="Playlist" id="lists"></select>
 <div class="row tools"><button id="create">+ New playlist</button><button id="edit" hidden>Edit playlist</button><small id="count"></small></div>
 <div id="editbox" hidden><label>Playlist name<input id="name" maxlength="60" placeholder="Morning session" autocomplete="off"></label><div id="choices"></div><div class="row tools"><button class="accent" id="save">Save playlist</button><button id="cancel">Cancel</button><button id="remove" hidden>Delete playlist</button></div><p role="alert" class="warn" id="editError"></p></div>
 <small id="notice" role="status"></small>
 <div id="local" class="mx"><strong id="song">Choose audio files</strong><small id="artist">HoliznaCC0 · Public Domain Lofi</small><div class="row"><small id="now">0:00</small><input type="range" aria-label="Position" id="seek" value="0" max="1000"><small id="end">0:00</small></div>
 <div class="row transport"><button id="prev" aria-label="Previous track">❙◀</button><button class="accent" id="play">Play</button><button id="next" aria-label="Next track">▶❙</button><button id="shuffle" aria-pressed="true">Shuffle</button></div>
 <div class="row"><button id="mute">Mute</button><input aria-label="Music volume" id="vol" type="range" value="20" max="100"><output id="pct">20%</output></div>
 <div data-track id="queue"></div><label>Add tracks from this device<input type="file" accept="audio/*" multiple id="files"></label>
 <small>Tracks and playlists are saved in this browser on this device. Clearing site data removes them.</small><p id="info"></p><p class="warn" id="err" role="alert"></p></div>
</section></div>`;
 const $=id=>ui.getElementById(id),lists=$('lists'),a=new Audio();let tracks=[],i=0,url='',attached=false;
 // HoliznaCC0 — Public Domain Lofi (CC0 1.0)
 // https://freemusicarchive.org/music/holiznacc0/public-domain-lofi
 // Ogg source: https://github.com/euuuuuuan/todak-public/tree/main/assets/music/lofi
 const sets=[['Morning tape'],['After hours'],['Lo-Fi Beats'],['#1 Trading Beats']]; // set 3 = our own tracks (J 1:34pm ET 19 Dec), studio/music/1ind-*.ogg, owned by #1 Indicators
 const library=[
  {"name": "Opening Range", "file": "1ind_01_Opening_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "First Green Candle", "file": "1ind_02_First_Green_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Pre-Market Coffee", "file": "1ind_03_Pre_Market_Coffee.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Level to Level", "file": "1ind_04_Level_to_Level.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Patience Pays", "file": "1ind_05_Patience_Pays.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Clean Reclaim", "file": "1ind_06_Clean_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Overnight Low", "file": "1ind_07_Overnight_Low.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Quiet Tape", "file": "1ind_08_Quiet_Tape.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Risk Off", "file": "1ind_09_Risk_Off.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Waiting on Price", "file": "1ind_10_Waiting_on_Price.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "The A+ Setup", "file": "1ind_11_The_A_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Trail the Runner", "file": "1ind_12_Trail_the_Runner.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Low Volume Drift", "file": "1ind_13_Low_Volume_Drift.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Partial at 2R", "file": "1ind_14_Partial_at_2R.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Back to Breakeven", "file": "1ind_15_Back_to_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Wick and Hold", "file": "1ind_16_Wick_and_Hold.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Range Day", "file": "1ind_17_Range_Day.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Midday Chop", "file": "1ind_18_Midday_Chop.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Cash Session", "file": "1ind_19_Cash_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Stop Under the Low", "file": "1ind_20_Stop_Under_the_Low.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Green Close", "file": "1ind_21_Green_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Slow Grind Up", "file": "1ind_22_Slow_Grind_Up.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Bid Stack", "file": "1ind_23_Bid_Stack.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Afterglow", "file": "1ind_24_Afterglow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Flat by Noon", "file": "1ind_25_Flat_by_Noon.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Late Session", "file": "1ind_26_Late_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Liquidity Sweep", "file": "1ind_27_Liquidity_Sweep.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Lofi"},
  {"name": "Calm Before CPI", "file": "1ind_28_Calm_Before_CPI.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Higher Lows", "file": "1ind_29_Higher_Lows.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Closing Bell", "file": "1ind_30_Closing_Bell.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Night Range", "file": "1ind_031_Night_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Midday Wick", "file": "1ind_032_Midday_Wick.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Slow Reclaim", "file": "1ind_033_Slow_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Sunday Pivot", "file": "1ind_034_Sunday_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Gold Levels", "file": "1ind_035_Gold_Levels.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Velvet Setup", "file": "1ind_036_Velvet_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Neon Grind", "file": "1ind_037_Neon_Grind.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Session Trend", "file": "1ind_038_Session_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Rotation", "file": "1ind_039_Futures_Rotation.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Session Reclaim", "file": "1ind_040_Session_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Signal Range", "file": "1ind_041_Signal_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Premarket Wick", "file": "1ind_042_Premarket_Wick.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Liquid Orderflow", "file": "1ind_043_Liquid_Orderflow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Liquid Range", "file": "1ind_044_Liquid_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Fresh Signal", "file": "1ind_045_Fresh_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Midnight Momentum", "file": "1ind_046_Midnight_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Silent Setup", "file": "1ind_047_Silent_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Premarket Runner", "file": "1ind_048_Premarket_Runner.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Quiet Close", "file": "1ind_049_Quiet_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Fresh Setup", "file": "1ind_050_Fresh_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Fresh Session", "file": "1ind_051_Fresh_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Afternoon Drift", "file": "1ind_052_Afternoon_Drift.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Fresh Bounce", "file": "1ind_053_Fresh_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Overnight Breakeven", "file": "1ind_054_Overnight_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Clean Ladder", "file": "1ind_055_Clean_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Fresh Bid", "file": "1ind_056_Fresh_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Signal Pullback", "file": "1ind_057_Signal_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Copper Flow", "file": "1ind_058_Copper_Flow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Copper Session", "file": "1ind_059_Copper_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Green Breakout", "file": "1ind_060_Green_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Lunar Setup", "file": "1ind_061_Lunar_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Session Runner", "file": "1ind_062_Session_Runner.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Quiet Setup", "file": "1ind_063_Quiet_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Clean Pullback", "file": "1ind_064_Clean_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Slow Breakeven", "file": "1ind_065_Slow_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Gold Drift", "file": "1ind_066_Gold_Drift.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Quiet Bid", "file": "1ind_067_Quiet_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Morning Flow", "file": "1ind_068_Morning_Flow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Golden Trend", "file": "1ind_069_Golden_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Premarket Reclaim", "file": "1ind_070_Premarket_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Silent Tape", "file": "1ind_071_Silent_Tape.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Midnight Breakout", "file": "1ind_072_Midnight_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Neon Momentum", "file": "1ind_073_Neon_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Green Bid", "file": "1ind_074_Green_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Late Squeeze", "file": "1ind_075_Late_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Session Breakeven", "file": "1ind_076_Session_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Squeeze", "file": "1ind_077_Futures_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Gold Bid", "file": "1ind_078_Gold_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Green Squeeze", "file": "1ind_079_Green_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Opening Orderflow", "file": "1ind_080_Opening_Orderflow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Lunar Pivot", "file": "1ind_081_Lunar_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Steady Close", "file": "1ind_082_Steady_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Midnight Grind", "file": "1ind_083_Midnight_Grind.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Velvet Breakout", "file": "1ind_084_Velvet_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Electric Setup", "file": "1ind_085_Electric_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Patient Signal", "file": "1ind_086_Patient_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Golden Momentum", "file": "1ind_087_Golden_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Liquid Pullback", "file": "1ind_088_Liquid_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Green Orderflow", "file": "1ind_089_Green_Orderflow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Neon Flow", "file": "1ind_090_Neon_Flow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Midday Bounce", "file": "1ind_091_Midday_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Slow Entry", "file": "1ind_092_Slow_Entry.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Midday Close", "file": "1ind_093_Midday_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Ocean Candle", "file": "1ind_094_Ocean_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Copper Target", "file": "1ind_095_Copper_Target.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Patient Balance", "file": "1ind_096_Patient_Balance.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Lunar Momentum", "file": "1ind_097_Lunar_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Slow Tape", "file": "1ind_098_Slow_Tape.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Quiet Range", "file": "1ind_099_Quiet_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Lunar Squeeze", "file": "1ind_100_Lunar_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Pivot", "file": "1ind_101_Futures_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Clean Squeeze", "file": "1ind_102_Clean_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Ocean Close", "file": "1ind_103_Ocean_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Neon Wick", "file": "1ind_104_Neon_Wick.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Futures Retest", "file": "1ind_105_Futures_Retest.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Quiet Squeeze", "file": "1ind_106_Quiet_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Range", "file": "1ind_107_Futures_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Copper Close", "file": "1ind_108_Copper_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Golden Grind", "file": "1ind_109_Golden_Grind.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Electric Signal", "file": "1ind_110_Electric_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Steady Pullback", "file": "1ind_111_Steady_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Late Balance", "file": "1ind_112_Late_Balance.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Ocean Bid", "file": "1ind_113_Ocean_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Neon Rotation", "file": "1ind_114_Neon_Rotation.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Opening Ladder", "file": "1ind_115_Opening_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Signal Retest", "file": "1ind_116_Signal_Retest.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Session Close", "file": "1ind_117_Session_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Signal Setup", "file": "1ind_118_Signal_Setup.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Green Signal", "file": "1ind_119_Green_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Golden Close", "file": "1ind_120_Golden_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Electric Squeeze", "file": "1ind_121_Electric_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Morning Range", "file": "1ind_122_Morning_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Silent Pullback", "file": "1ind_123_Silent_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Ocean Wick", "file": "1ind_124_Ocean_Wick.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Liquid Breakout", "file": "1ind_125_Liquid_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Velvet Close", "file": "1ind_126_Velvet_Close.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Overnight Rotation", "file": "1ind_127_Overnight_Rotation.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Morning Breakout", "file": "1ind_128_Morning_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Steady Entry", "file": "1ind_129_Steady_Entry.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Late Range", "file": "1ind_130_Late_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Midnight Range", "file": "1ind_131_Midnight_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Balance", "file": "1ind_132_Futures_Balance.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Sunday Bounce", "file": "1ind_133_Sunday_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Overnight Balance", "file": "1ind_134_Overnight_Balance.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Quiet Reclaim", "file": "1ind_135_Quiet_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Patient Target", "file": "1ind_136_Patient_Target.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Morning Ladder", "file": "1ind_137_Morning_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Velvet Wick", "file": "1ind_138_Velvet_Wick.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Late Breakout", "file": "1ind_139_Late_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Night Tape", "file": "1ind_140_Night_Tape.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Futures Target", "file": "1ind_141_Futures_Target.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Silent Runner", "file": "1ind_142_Silent_Runner.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Gold Signal", "file": "1ind_143_Gold_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Afternoon Trend", "file": "1ind_144_Afternoon_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Patient Bounce", "file": "1ind_145_Patient_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Afternoon Reclaim", "file": "1ind_146_Afternoon_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Copper Reclaim", "file": "1ind_147_Copper_Reclaim.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Lunar Pullback", "file": "1ind_148_Lunar_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Futures Bounce", "file": "1ind_149_Futures_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Morning Session", "file": "1ind_150_Morning_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Gold Candle", "file": "1ind_151_Gold_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Gold Trend", "file": "1ind_152_Gold_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Fresh Pullback", "file": "1ind_153_Fresh_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Neon Signal", "file": "1ind_154_Neon_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Patient Range", "file": "1ind_155_Patient_Range.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Neon Pivot", "file": "1ind_156_Neon_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Overnight Drift", "file": "1ind_157_Overnight_Drift.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Late Breakeven", "file": "1ind_158_Late_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Signal Tape", "file": "1ind_159_Signal_Tape.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Quiet Trend", "file": "1ind_160_Quiet_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Steady Bid", "file": "1ind_161_Steady_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Sunday Signal", "file": "1ind_162_Sunday_Signal.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Velvet Orderflow", "file": "1ind_163_Velvet_Orderflow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Neon Retest", "file": "1ind_164_Neon_Retest.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Fresh Rotation", "file": "1ind_165_Fresh_Rotation.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Copper Ladder", "file": "1ind_166_Copper_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Green Breakeven", "file": "1ind_167_Green_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Night Breakout", "file": "1ind_168_Night_Breakout.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Signal Balance", "file": "1ind_169_Signal_Balance.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Night Candle", "file": "1ind_170_Night_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Copper Trend", "file": "1ind_171_Copper_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Opening Retest", "file": "1ind_172_Opening_Retest.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Patient Flow", "file": "1ind_173_Patient_Flow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Midday Levels", "file": "1ind_174_Midday_Levels.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Silent Ladder", "file": "1ind_175_Silent_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Liquid Momentum", "file": "1ind_176_Liquid_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Steady Drift", "file": "1ind_177_Steady_Drift.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Neon Candle", "file": "1ind_178_Neon_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Sunday Session", "file": "1ind_179_Sunday_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Opening Pivot", "file": "1ind_180_Opening_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Clean Entry", "file": "1ind_181_Clean_Entry.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Steady Momentum", "file": "1ind_182_Steady_Momentum.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Morning Bounce", "file": "1ind_183_Morning_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Velvet Levels", "file": "1ind_184_Velvet_Levels.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Opening Levels", "file": "1ind_185_Opening_Levels.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Night Runner", "file": "1ind_186_Night_Runner.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Session Levels", "file": "1ind_187_Session_Levels.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Gold Target", "file": "1ind_188_Gold_Target.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Electric Breakeven", "file": "1ind_189_Electric_Breakeven.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Midday Trend", "file": "1ind_190_Midday_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Overnight Pivot", "file": "1ind_191_Overnight_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Signal Pivot", "file": "1ind_192_Signal_Pivot.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Morning Entry", "file": "1ind_193_Morning_Entry.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Morning Retest", "file": "1ind_194_Morning_Retest.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Night Squeeze", "file": "1ind_195_Night_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Copper Grind", "file": "1ind_196_Copper_Grind.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Golden Session", "file": "1ind_197_Golden_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Futures Session", "file": "1ind_198_Futures_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Golden Orderflow", "file": "1ind_199_Golden_Orderflow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Night Pullback", "file": "1ind_200_Night_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Midnight Squeeze", "file": "1ind_201_Midnight_Squeeze.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Copper Pullback", "file": "1ind_202_Copper_Pullback.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Afternoon Flow", "file": "1ind_203_Afternoon_Flow.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Clean Bounce", "file": "1ind_204_Clean_Bounce.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Patient Ladder", "file": "1ind_205_Patient_Ladder.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Futures Trend", "file": "1ind_206_Futures_Trend.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Final Hour", "file": "1ind_207_Final_Hour.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Last Candle", "file": "1ind_208_Last_Candle.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "After the Bell", "file": "1ind_209_After_the_Bell.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Weekly Open", "file": "1ind_210_Weekly_Open.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {"name": "Sunday Futures", "file": "1ind_211_Sunday_Futures.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Market Wrap", "file": "1ind_212_Market_Wrap.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Green Week", "file": "1ind_213_Green_Week.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Night drive"},
  {"name": "Silent Bid", "file": "1ind_214_Silent_Bid.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Chill trap"},
  {"name": "Golden Hour", "file": "1ind_215_Golden_Hour.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Upbeat jazz-hop"},
  {"name": "Overnight Session", "file": "1ind_216_Overnight_Session.ogg", "group": 3, "artist": "#1 Indicators \u00b7 Boom bap lofi"},
  {
    "name": "Bubbles",
    "file": "Bubbles_Lofi_Bright_Relaxed.ogg",
    "group": 0
  },
  {
    "name": "Shimmer",
    "file": "Shimmer_LoFi_Chill.ogg",
    "group": 0
  },
  {
    "name": "Reminders",
    "file": "Reminders_Lofi_Calm_Nostalgic.ogg",
    "group": 0
  },
  {
    "name": "Moon Unit",
    "file": "Moon_Unit_Lofi_Reflection_Dreamy.ogg",
    "group": 1
  },
  {
    "name": "One Night In France",
    "file": "One_Night_In_France_Lofi_Nostalgic_Chill.ogg",
    "group": 1
  },
  {
    "name": "Tokyo Sunset",
    "file": "Tokyo_Sunset_Lofi_Peaceful_Soft.ogg",
    "group": 1
  },
  {
    "name": "Calm Currents",
    "file": "Calm_Currents_Lofi_Relax_Calm.ogg",
    "group": 2
  },
  {
    "name": "Lucid",
    "file": "Lucid_Lofi_Dreamy_Chill.ogg",
    "group": 2
  },
  {
    "name": "Ode To Forgetting",
    "file": "Ode_To_Forgetting_Lofi_Chill_Relax.ogg",
    "group": 2
  },
  {
    "name": "Peaceful Drift",
    "file": "Peaceful_Drift_Lofi_Nostalgic_Calm.ogg",
    "group": 2
  },
  {
    "name": "Saturation",
    "file": "Saturation_Lofi_Calm_Relaxed.ogg",
    "group": 2
  },
  {
    "name": "Still Life",
    "file": "Still_Life_Lofi_Chill_Nostalgic.ogg",
    "group": 2
  }
];
 library.forEach(t=>t.id='beat:'+t.file);
 let random=true,bag=[],history=[],future=[],files=[],saved=[],editing=null,dbPromise,version=0;
 const allTracks=()=>[...files,...library];
 const currentList=()=>saved.find(p=>p.id===lists.value);
 const note=t=>$('notice').textContent=t;
 function database(){
  if(!dbPromise) dbPromise=new Promise((resolve,reject)=>{
   const req=indexedDB.open('oneind-studio-audio',1);
   req.onupgradeneeded=()=>{for(const name of ['songs','mixes'])req.result.createObjectStore(name,{keyPath:'id'})};
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });return dbPromise;
 }
 async function store(name,fn,mode='readwrite'){
  const db=await database();return new Promise((resolve,reject)=>{
   const tx=db.transaction(name,mode),result=fn(tx.objectStore(name));
   tx.oncomplete=()=>resolve(result?.result);tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
  });
 }
 function options(pick){
  lists.replaceChildren();[3,2,0,1].forEach(n=>lists.add(new Option(sets[n][0]+(n===3?' · '+library.filter(t=>t.group===3).length+' tracks':''),n)));
  lists.add(new Option('All beats · '+library.length+' tracks','all'));
  lists.add(new Option('My audio files · '+files.length,'local'));
  if(saved.length){const group=document.createElement('optgroup');group.label='My playlists';for(const p of saved)group.append(new Option(p.name,p.id));lists.append(group)}
  lists.value=pick;if(!lists.value)lists.value='3';
 }
 function selection(){const p=currentList();if(p){const map=new Map(allTracks().map(t=>[t.id,t]));return p.ids.map(id=>map.get(id)).filter(Boolean)}return lists.value==='local'?files:library.filter(t=>lists.value==='all'||t.group===+lists.value)}
 function resetOrder(){bag=tracks.map((_,n)=>n).filter(n=>n!==i);history=[];future=[]}
 function controls(){ $('edit').hidden=!currentList()&&!(lists.value==='local'&&files.length);$('edit').textContent=lists.value==='local'?'Manage files':'Edit playlist';$('count').textContent=tracks.length+(tracks.length===1?' track':' tracks') }
 function change(){a.pause();$('err').textContent='';tracks=selection();controls();if(tracks.length){load(0,false)}else{if(url)URL.revokeObjectURL(url);url='';a.removeAttribute('src');a.load();$('artist').hidden=true;$('song').textContent=lists.value==='local'?'Add audio files below':'Edit this playlist to add tracks';$('queue').replaceChildren();$('now').textContent=$('end').textContent='0:00';$('seek').value=0;paint()}resetOrder()}
 function closeEditor(){editing=null;$('editbox').hidden=true;$('choices').replaceChildren();$('editError').textContent=''}
 lists.onchange=()=>{closeEditor();note('');change()};
 function showEditor(p){
  const local=p==='local';editing=local?'local':p?.id||'new';note('');$('editError').textContent='';$('editbox').hidden=false;$('name').parentElement.hidden=local;$('name').value=p?.name||'';
  $('remove').hidden=!p||local;$('save').textContent=local?'Remove selected':'Save playlist';
  const choices=$('choices');choices.replaceChildren();const ids=new Set(p?.ids||[]);
  function section(title,items){if(!items.length)return;const h=document.createElement('small');h.textContent=title;choices.append(h);for(const t of items){const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.value=t.id;box.checked=ids.has(t.id);label.append(box,document.createTextNode(t.name));choices.append(label)}}
  section(local?'Select files to remove from this browser':'My audio files',files);if(!local)[3,2,0,1].forEach(n=>section(sets[n][0],library.filter(t=>t.group===n)));
  if(!local)$('name').focus();
 }
 $('create').onclick=()=>showEditor(null);$('edit').onclick=()=>showEditor(lists.value==='local'?'local':currentList());$('cancel').onclick=closeEditor;
 const storageError=e=>e?.name==='QuotaExceededError'?'Not enough browser storage. Free up space and try again.':'Could not save in this browser. Check site storage permissions.';
 async function refresh(pick){
  const stamp=++version;const [songs,mixes]=await Promise.all(['songs','mixes'].map(n=>store(n,s=>s.getAll(),'readonly')));if(stamp!==version)return;
  files=songs.sort((a,b)=>a.added-b.added);saved=mixes.sort((a,b)=>a.name.localeCompare(b.name));
  const old=tracks[i]?.id;options(!a.paused?lists.value:pick||lists.value);const updated=selection(),idx=updated.findIndex(t=>t.id===old);
  if(idx>=0){const changed=updated.length!==tracks.length||updated.some((t,j)=>t.id!==tracks[j]?.id);tracks=updated;i=idx;if(changed){resetOrder();drawQueue()}controls()}
  else if(a.paused)change();else note('Your current queue will continue until you switch playlists.');
 }
 function changed(){try{localStorage.setItem('oneind-music-update',crypto.randomUUID())}catch{}}
 addEventListener('storage',e=>{if(e.key==='oneind-music-update'&&host.isConnected)refresh().catch(()=>note('Reopen the player to update your lists.'))});
 async function write(fn){
  const buttons=['create','edit','save','remove','cancel','files','lists'];buttons.forEach(k=>$(k).disabled=true);
  try{const result=await fn();changed();closeEditor();await refresh(result.pick);note(result.message)}catch(e){if(editing)$('editError').textContent=storageError(e);else note(storageError(e))}finally{buttons.forEach(k=>$(k).disabled=false)}
 }
 $('save').onclick=()=>{
  const ids=[...$('choices').querySelectorAll('input:checked')].map(b=>b.value),name=$('name').value.trim();
  if(editing==='local'){
   if(!ids.length){$('editError').textContent='Select at least one file.';return}
   if(!a.paused){$('editError').textContent='Pause playback before removing files.';return}
   if(!confirm('Remove '+ids.length+' saved file(s) from this browser and all playlists? Your original files stay on your device.'))return;
   return write(async()=>{const db=await database();await new Promise((resolve,reject)=>{const tx=db.transaction(['songs','mixes'],'readwrite');ids.forEach(id=>tx.objectStore('songs').delete(id));const mixes=tx.objectStore('mixes');mixes.getAll().onsuccess=e=>e.target.result.forEach(p=>mixes.put({...p,ids:p.ids.filter(id=>!ids.includes(id))}));tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});return {pick:'local',message:'Removed from this browser.'}})
  }
  if(!name||!ids.length){$('editError').textContent='Enter a name and select at least one track.';return}
  if(saved.some(p=>p.id!==editing&&p.name.toLowerCase()===name.toLowerCase())){$('editError').textContent='Choose another playlist name.';return}
  const id=editing==='new'?'mix:'+crypto.randomUUID():editing;
  return write(async()=>{await store('mixes',s=>s.put({id,name,ids}));return {pick:id,message:'Saved “'+name+'” in this browser.'}})
 };
 $('remove').onclick=()=>{const id=editing;if(!a.paused){$('editError').textContent='Pause playback before deleting a playlist.';return}if(!confirm('Delete this playlist? Its tracks will stay in your library.'))return;write(async()=>{await store('mixes',s=>s.delete(id));return {pick:'3',message:'Playlist deleted.'}})};
 options('3');
 $('info').textContent=studio?'Music goes to members, YouTube when connected, and recordings. Use only audio cleared for streaming.':'Manage playlists here. Start program audio in Studio.';
 let syncMini=()=>{};
 if(studio?.mini){
  const wrap=document.createElement('div');studio.mini.append(wrap);const panel=wrap.attachShadow({mode:'open'});
  panel.innerHTML=`<style>
    :host{display:grid;gap:6px;color:#f4f7f6;font:12px system-ui}
    div{display:flex;align-items:center;gap:5px;min-width:0}
    button{color:inherit;font:600 12px system-ui;cursor:pointer;background:#181f23;border:1px solid #2b3438;border-radius:8px;min-width:0;height:29px;padding:0 7px}
    button:hover,button[aria-pressed=true]{color:#9bff74;border-color:#55934b}button:disabled{opacity:.4;cursor:default}
    .open{display:flex;align-items:center;gap:7px;width:100%;background:none;border:none;height:24px;padding:0;text-align:left}
    b{color:#92f869;font:700 10px monospace;letter-spacing:1px}span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;color:#d6dfe4}
    #play{background:#96f96a;color:#0c1d12;border:0;flex:1}#mute{font-size:11px;padding:0 3px;background:none;border:none;height:22px;color:#becbd2}
    input{width:0;flex:1;min-width:0;accent-color:#90ef62;margin:0;cursor:pointer}output{font:11px monospace;color:#c8d7da;min-width:30px;text-align:right}
    #shuffle{font-size:16px}button:focus-visible,input:focus-visible{outline:2px solid #94fa69}
   </style><button id="open" class="open" aria-label="Open music player"><b>♫ MUSIC</b><span id="track"></span>↗</button>
   <div><button id="prev" aria-label="Previous track">❙◀</button><button id="play">Play</button><button id="next" aria-label="Next track">▶❙</button><button id="shuffle" aria-label="Shuffle" title="Shuffle">⤨</button></div>
   <div><button id="mute">Mute</button><input type="range" min="0" max="100" id="vol" aria-label="Music volume"><output id="pct"></output></div>`;
  const small=id=>panel.getElementById(id);
  small('open').onclick=studio.expand;
  for(const k of ['prev','play','next','shuffle','mute'])small(k).onclick=()=>{$(k).click();syncMini()};
  small('vol').oninput=()=>{$('vol').value=small('vol').value;$('vol').oninput()};
  syncMini=()=>{
   const label=$('err').textContent||$('song').textContent;small('track').textContent=label;small('open').title=label+' · Open playlists';
   for(const k of ['prev','play','next','shuffle'])small(k).disabled=!tracks.length;
   small('play').textContent=a.paused?'Play':'Pause';small('mute').textContent=a.muted?'Unmute':'Mute';small('shuffle').setAttribute('aria-pressed',String(random));
   small('vol').value=$('vol').value;small('pct').textContent=$('pct').textContent;
  };
  new MutationObserver(syncMini).observe($('err'),{childList:true});
 }
 function paint(){const on=!a.paused;$('play').textContent=on?'Pause':'Play';$('mode').textContent=studio?(on?'Program mix':'Stopped'):'Music library';studio?.status(on);syncMini();for(const k of ['play','prev','next','seek','shuffle'])$(k).disabled=!tracks.length}
 function volume(){const n=+$('vol').value;$('pct').textContent=n+'%';$('mute').textContent=a.muted?'Unmute':'Mute';if(studio&&attached)studio.volume(a.muted?0:n/100);else a.volume=n/100;syncMini()}
 $('vol').oninput=()=>{a.muted=false;volume()};$('mute').onclick=()=>{a.muted=!a.muted;volume()};volume();
 async function play(){try{$('err').textContent='';if(studio){a.volume=1;await studio.attach(a,a.muted?0:+$('vol').value/100);attached=true;volume()}await a.play()}catch(e){if(e.name!=='AbortError')$('err').textContent='Playback failed. '+e.message}paint()}
 function drawQueue(){const q=$('queue');q.replaceChildren();tracks.forEach((t,j)=>{const b=document.createElement('button');b.dataset.number=String(j+1);b.textContent=t.name;b.title=t.name;b.setAttribute('aria-pressed',String(i===j));b.onclick=()=>{load(j,true);resetOrder()};q.append(b)});const item=q.children[i];if(item)q.scrollTop=item.offsetTop-q.firstElementChild.offsetTop-(q.clientHeight-item.offsetHeight)/2}
 function load(n,go){a.pause();if(url)URL.revokeObjectURL(url);i=(n+tracks.length)%tracks.length;const t=tracks[i];url=t.file?'':URL.createObjectURL(t.blob);a.src=url||'/studio/music/'+t.file;$('artist').hidden=!!url;$('artist').textContent=t.artist||'HoliznaCC0 · Public Domain Lofi';$('end').textContent='–:––';$('now').textContent='0:00';$('seek').value=0;$('err').textContent='';$('song').textContent=t.file?t.name:t.name.replace(/\.[^.]+$/,'');drawQueue();paint();if(go)play()}
 $('files').onchange=e=>{
  const incoming=Array.from(e.target.files);e.target.value='';if(!incoming.length)return;
  const unique=new Map();for(const f of incoming){if(!f.size||(!f.type.startsWith('audio/')&&!/\.(mp3|m4a|wav|aac|opus|flac|ogg|webm)$/i.test(f.name)))continue;const id='audio:'+JSON.stringify([f.name,f.size,f.lastModified]);unique.set(id,{id,name:f.name,blob:f,added:Date.now()+unique.size})}
  if(!unique.size)return note('Choose non-empty audio files.');
  note('Saving in this browser…');write(async()=>{await store('songs',s=>{for(const song of unique.values())s.put(song)});return {pick:'local',message:'Saved to My audio files. Use New playlist or Edit playlist to add songs to a mix.'+(incoming.length>unique.size?' Duplicate or unsupported selections skipped.':'')}})
 };
 $('play').onclick=()=>a.paused?play():a.pause();$('prev').onclick=()=>{if(!random)return load(i-1,!a.paused);if(!history.length){a.currentTime=0;return}future.push(i);load(history.pop(),!a.paused)};
 $('shuffle').onclick=()=>{random=!random;$('shuffle').setAttribute('aria-pressed',String(random));resetOrder();syncMini()};
 function next(go){
  if(!random||tracks.length<2)return load(i+1,go);
  history.push(i);if(history.length>100)history.shift();
  if(future.length)return load(future.pop(),go);
  if(!bag.length){bag=tracks.map((_,n)=>n).filter(n=>n!==i);const first=bag.splice(Math.floor(Math.random()*bag.length),1)[0];bag.push(i);return load(first,go)}
  load(bag.splice(Math.floor(Math.random()*bag.length),1)[0],go)
 }
 $('next').onclick=()=>next(!a.paused);a.onended=()=>next(true);a.onpause=a.onplay=paint;a.onerror=()=>{if(!a.hasAttribute('src'))return;$('err').textContent='Track unavailable. Try Next or choose another audio file.'};
 const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');a.ontimeupdate=a.onloadedmetadata=()=>{$('now').textContent=time(a.currentTime);$('end').textContent=time(a.duration||0);$('seek').value=a.duration?1000*a.currentTime/a.duration:0};$('seek').oninput=()=>{if(a.duration)a.currentTime=a.duration*$('seek').value/1000};
 change();refresh().catch(()=>note('Browser storage unavailable. Built-in beats are still available.'));return {stop:()=>{a.pause();if(a.src)a.currentTime=0}};
}
