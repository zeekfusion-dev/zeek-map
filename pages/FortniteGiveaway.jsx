import React from 'react';
import './FortniteGiveaway.css';

export default function FortniteGiveaway(){
 return <main className="fn-giveaway">
  <div className="fn-hero">
   <p className="fn-overline">ZEEKFUSION • COMMUNITY</p>
   <h1>Fortnite<br/>Giveaway</h1>
   <p className="fn-promise">If Zeek wins cash in a featured Fortnite tournament, <strong>50% of his prize money goes to viewers.</strong></p>
   <a className="fn-watch" href="https://kick.com/zeekfusion">Watch on Kick</a>
  </div>
  <section className="fn-details" aria-label="Giveaway status">
   <h2>Entries aren’t open yet</h2>
   <p>Eligible streams, free entry instructions, and how viewers will be selected will be posted here before entries open. If Zeek doesn’t win cash, there’s no prize pool.</p>
   <p className="fn-note">A ZeekFusion giveaway. Not sponsored by Epic Games or Kick.</p>
  </section>
 </main>;
}
