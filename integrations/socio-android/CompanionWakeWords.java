package com.emp.emergencias;
import java.util.Arrays;
import java.util.Locale;
import java.text.Normalizer;
/** Pure recognition policy, deliberately incapable of dispatching or dialing. */
final class CompanionWakeWords {
 static final String[] KEYWORDS={"clara","hola clara","compañía","hola compañía","compañía tres sesenta","compañía trescientos sesenta","necesito ayuda","auxilio","emergencia","ambulancia","no puedo respirar","me caí","me duele el pecho","llamar a emp","[unk]"};
 static boolean confirms(String phrase,double score,boolean forSos){
  if(phrase==null||!Double.isFinite(score)||score<0.90)return false;
  String t=phrase.toLowerCase(Locale.ROOT).trim().replace("sí","si");
  if(t.equals("si"))return true;
  return forSos?(t.equals("si enviar alerta")||t.equals("si necesito ayuda")):t.equals("si ya la tomé")||t.equals("si ya la tome");
 }
 static String classify(String text){
  String t=Normalizer.normalize(text==null?"":text,Normalizer.Form.NFD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).trim().replaceAll("\\s+"," ");
  if(t.contains("[unk]"))return "";
  if(Arrays.asList("necesito ayuda","auxilio","emergencia","ambulancia","no puedo respirar","me cai","me duele el pecho").contains(t))return "help";
  if(Arrays.asList("clara","hola clara","compania","hola compania","compania tres sesenta","compania trescientos sesenta","llamar a emp").contains(t))return "wake";
  return "";
 }
}
