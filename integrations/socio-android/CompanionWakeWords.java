package com.emp.emergencias;
import java.util.Locale;
import java.text.Normalizer;
import java.util.regex.Pattern;

/** Pure recognition policy. Never dispatches or dials. Only final transcripts are eligible. */
final class CompanionWakeWords {
 static final long SOS_WINDOW_MS=14000L;
 static final double SOS_MIN_CONFIDENCE=0.75;
 static final String QUESTION="¿Aviso ahora de tu emergencia a Central emep?";
 static final String RETRY="No te entendí bien. ¿Aviso a Central emep?";
 // Keep the text simulator equivalent. tests/emma.test.cjs checks both patterns.
 private static final Pattern YES=Pattern.compile("^(?:(?:emma|ema|por favor|porfa|si|dale|ok|okay|okey|o k|bueno|claro|ya|rapido) ){0,5}(?:si|si y (?:ok|dale)|ok|okay|okey|o k|dale|de acuerdo|afirmativo|por supuesto|seguro que si|claro(?: que si)?|por favor|porfa|hacelo|hazlo|mandala|enviala|mandamela|enviamela|que venga|que vengan|llama|llamalos|avisa(?:les)?(?: a (?:la )?central)?|manda(?:r)? (?:la |una )?alerta|envia(?:r)? (?:la |una )?alerta|la necesito|necesito (?:ayuda|asistencia|una|que venga|que la mandes)|es (?:una )?(?:emergencia|urgencia)|(?:(?:necesito|quiero|manda|mandame|envia|enviame|pedi|pedime|llama|(?:(?:necesito|quiero) )?que (?:venga|manden|me manden)) )?(?:la |una |un )?(?:ambulancia|emergencia|movil|sos))(?: (?:si|ok|okay|okey|dale|ahora|ya|mismo|por favor|porfa|emma|ema|urgente|rapido|enseguida|gracias|a central)){0,5}(?: no puedo (?:respirar|levantarme|moverme))?$");
 private static final Pattern STOP=Pattern.compile("\\b(?:no(?! puedo (?:respirar|levantarme|moverme)\\b)|nunca|tampoco|cancel\\w*|negativo|esper\\w*|para|detene\\w*|basta|olvida\\w*|mentira|equivoque|falsa alarma|mejor luego|dejalo|todavia no)\\b");
 private static final Pattern HELP=Pattern.compile("\\b(?:ayuda|ayudame|ayudenme|ayudanos|necesito que me (?:ayudes|ayuden)|auxilio|socorro|emergencia|emergencias|ambulancia|urgencia|me cai|me he caido|me acabo de caer|me duele el pecho|dolor (?:en el |de )?pecho|no puedo respirar|me cuesta respirar|me falta (?:el )?aire|me ahogo|me estoy ahogando|me siento (?:muy )?mal|me estoy sintiendo (?:muy |bastante )?mal|no me siento bien|me esta pasando algo|me voy a desmayar|no (?:me )?puedo levantar(?:me)?|no responde|no respira|que venga alguien|manda(?:me)? (?:a )?alguien|estoy en el piso|sangrado|estoy sangrando|sos|s o s)\\b");
 private static String normalize(String raw){
  return Normalizer.normalize(raw==null?"":raw,Normalizer.Form.NFD).replaceAll("\\p{M}","")
    .toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9 ]"," ").trim().replaceAll(" +"," ");
 }
 static String verdict(String raw,double score){
  if(raw==null||raw.contains("[unk]")||raw.contains("?")||raw.contains("¿"))return "unclear";
  String t=normalize(raw);
  if(t.length()>160||t.isEmpty())return "unclear";
  // A negative or contradiction ends this request even if the transcript also contains 'sí'.
  if(STOP.matcher(t).find())return "no";
  if(!Double.isFinite(score)||score<SOS_MIN_CONFIDENCE||score>1)return "unclear";
  return YES.matcher(t).matches()?"yes":"unclear";
 }
 static boolean confirms(String phrase,double score,boolean forSos){
  if(forSos)return "yes".equals(verdict(phrase,score));
  if(phrase==null||!Double.isFinite(score)||score<0.90||score>1)return false;
  String t=phrase.toLowerCase(Locale.ROOT).trim().replace("sí","si");
  return t.equals("si")||t.equals("si ya la tomé")||t.equals("si ya la tome");
 }
 static String classify(String text){
  if(text==null||text.contains("[unk]"))return "";
  String t=normalize(text);
  if(t.matches("(hola )?(emma|ema|compania|compania tres sesenta|compania trescientos sesenta)|llamar a emp"))return "wake";
  if(t.matches(".*\\b(no (necesito|quiero|mandes|llames|es)|cancelar|como funciona|estado de|quien sos|ayuda (con|para))\\b.*"))return "";
  return HELP.matcher(t).find()?"help":"";
 }
}
