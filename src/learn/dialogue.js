// [INVENTED] Lia and Jo speak only about their own fictional visit.
// The player may explore the same topics by typing. Text never leaves this turn.
export const lines = {
  meeting: [
    'Lia',
    'I’m Lia. Would you like me to walk with you?',
    'Soy Lia. ¿Quieres que te acompañe?',
    'Lia vagyok. Elkísérhetlek?',
  ],
  cup: [
    'Lia',
    'I brought broth in the blue cup. May I bring it closer?',
    'He traído caldo en la taza azul. ¿Puedo acercártela?',
    'Levest hoztam a kék csészében. Közelebb vihetem a csészét?',
  ],
  garden: [
    'Jo',
    'The wind keeps catching this little tree. Could you steady it while I tie the cord?',
    'El viento no deja de sacudir este arbolito. ¿Podrías sujetarlo mientras ato la cuerda?',
    'A szél folyton belekap ebbe a kis fába. Megtartanád, amíg megkötöm a zsinórt?',
  ],
  park: [
    'Lia',
    'The bench by the water is my favorite. What would you like to know?',
    'Mi banco favorito está junto al agua. ¿Qué te gustaría saber?',
    'A víz melletti pad a kedvencem. Mire vagy kíváncsi?',
  ],
  company: [
    'Lia',
    'When I arrived, someone sat nearby and let me choose the first words. I can do that for you.',
    'Cuando llegué, alguien se sentó cerca de mí y esperó a que yo hablara primero. Puedo hacer lo mismo contigo.',
    'Amikor ideértem, valaki leült a közelemben, és megvárta, hogy én szólaljak meg először. Ha szeretnéd, én is így maradok melletted.',
  ],
  quiet: [
    'Lia',
    'Of course. I’ll leave the other end of the bench free. Just wave if you want company.',
    'Claro. Dejaré libre el otro extremo del banco. Hazme una señal si quieres compañía.',
    'Persze. Szabadon hagyom a pad másik végét. Ints, ha társaságra vágysz.',
  ],
  unsure: [
    'Lia',
    'We can stay right here. What feels easier, a little space or someone beside you?',
    'Podemos quedarnos aquí. ¿Qué te resultaría más cómodo: un poco de espacio o tener a alguien a tu lado?',
    'Itt maradhatunk. Mi esne jobban? Egy kis nyugalom egyedül, vagy ha valaki melletted maradna?',
  ],
  place: [
    'Lia',
    'This is the Park. That arch leads to the Chambers. I go there for a warm drink when I need a break.',
    'Este es el parque. Ese arco lleva a las salas. Cuando necesito descansar voy allí a tomar algo caliente.',
    'Ez a park. A boltív a termekhez vezet. Ha pihenésre vágyom, ott iszom valami meleget.',
  ],
  whyCup: [
    'Lia',
    'I chipped the rim of my first cup. I still reach for it because I remember who handed it to me.',
    'Desportillé el borde de mi primera taza. Todavía la elijo porque recuerdo quién me la dio.',
    'Kicsorbítottam az első csészém peremét. Még mindig érte nyúlok, mert emlékszem, kitől kaptam.',
  ],
  who: [
    'Lia',
    'A gardener named Jo. We sat listening to rain on the glass roof until the broth went cold.',
    'Jo, que cuida el jardín. Nos sentamos a escuchar la lluvia sobre el techo de cristal hasta que se enfrió el caldo.',
    'Jo, a kertész. Addig hallgattuk az üvegtetőn kopogó esőt, amíg a leves kihűlt.',
  ],
  tree: [
    'Jo',
    'I planted it for shade. By next summer the people on that bench might stay through the afternoon.',
    'Lo planté para dar sombra. Para el próximo verano, quizá quienes se sienten en ese banco puedan quedarse toda la tarde.',
    'Azért ültettem, hogy árnyékot adjon. Jövő nyáron talán már egész délután ott lehet ülni azon a padon.',
  ],
  how: [
    'Jo',
    'If you feel like helping, hold the low branch gently. I’ll tie a loose loop so the trunk can grow.',
    'Si quieres ayudar, sujeta con cuidado la rama baja. Dejaré el lazo flojo para que el tronco pueda crecer.',
    'Ha van kedved segíteni, finoman fogd meg az alsó ágat. Laza hurkot kötök, hogy a törzs nőhessen.',
  ],
  tired: [
    'Jo',
    'Then let’s rest. Another gardener is on the way. We could watch the light move across the leaves.',
    'Descansemos. Ya viene otra persona que cuida el jardín. Podemos mirar cómo se mueve la luz sobre las hojas.',
    'Akkor pihenjünk. Már úton van egy másik kertész. Nézhetjük, ahogy a fény jár a leveleken.',
  ],
  rain: [
    'Jo',
    'Lia and I once sat through a whole rainstorm. The broth went cold. I remember laughing about that.',
    'Una vez Lia y yo nos quedamos sentados durante toda una tormenta. El caldo se enfrió. Recuerdo que nos reímos de eso.',
    'Egyszer Liával végigültünk egy egész zivatart. Kihűlt a leves. Emlékszem, hogy ezen nevettünk.',
  ],
}
export const replies = {
  place: 'Where are we?',
  company: 'Will you stay with me?',
  quiet: 'Can I have some quiet?',
  unsure: 'I feel unsure.',
  whyCup: 'Why this cup?',
  who: 'Who gave it to you?',
  tree: 'Why plant a tree here?',
  how: 'What would help?',
  tired: 'I need a break.',
  rain: 'How do you know Lia?',
}
const topics = {
  meeting: ['place', 'unsure', 'company'],
  place: ['company', 'whyCup'],
  unsure: ['quiet', 'company'],
  company: ['quiet', 'who'],
  cup: ['whyCup', 'unsure'],
  whyCup: ['who', 'company'],
  who: ['place', 'quiet'],
  quiet: ['company', 'place'],
  garden: ['tree', 'how', 'tired'],
  tree: ['how', 'rain'],
  tired: ['rain', 'tree'],
  how: ['tired', 'tree'],
  rain: ['tree', 'how'],
}
export function choicesFor(id) {
  return topics[id] || topics[lines[id][0] === 'Jo' ? 'garden' : 'meeting']
}
