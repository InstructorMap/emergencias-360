package com.emp.emergencias;
public class CompanionWakeWordsTest {
 private static void expect(String phrase,String result){if(!result.equals(CompanionWakeWords.classify(phrase)))throw new AssertionError("Unexpected wake classification: "+phrase);}
 public static void main(String[] args){
   expect("Hola Compañía","wake");expect("compañía tres sesenta","wake");expect("llamar a EMP","wake");
   expect("auxilio","help");expect("necesito ayuda","help");expect("Me caí","help");expect("  no puedo respirar  ","help");
   expect("la compañía tiene oficinas","");expect("no necesito ayuda","");expect("[unk] auxilio","");expect("","");expect(null,"");
   expect("Emma","wake");expect("hola Emma","wake");expect("sí","");expect("Ema","wake");
   expect("Emma por favor me caí en la cocina","help");expect("necesito una ambulancia ahora","help");
   expect("me falta el aire","help");expect("no quiero la ambulancia","");expect("ayuda con mi cuenta","");
   expect("necesito que me ayuden, por favor","help");
   for(String text:new String[]{"si","sí","sí enviar alerta","sí necesito ayuda","necesito ayuda","dale","claro que sí","sí y ok","sí, sí",
     "sí necesito una ambulancia","por favor","si no puedo respirar","necesito la ambulancia",
     "mandala","que venga","ok","okey","OK, dale","sí rápido","hacelo","quiero que venga una ambulancia"})
    if(!CompanionWakeWords.confirms(text,0.97,true))throw new AssertionError(text);
   for(String text:new String[]{"no","no si","sí ya la tomé","auxilio","si no","[unk]","sí, esperá","sí pero no","si me caigo","sí, no la mandes",
       "no puedo respirar","¿sí?","ok no","la ambulancia ya llegó","sí mejor no",""})
    if(CompanionWakeWords.confirms(text,1,true))throw new AssertionError(text);
   if(CompanionWakeWords.confirms("sí",0.6,true)||CompanionWakeWords.confirms("sí",Double.NaN,true)
      ||CompanionWakeWords.confirms("sí enviar alerta",1,false))throw new AssertionError("Ambiguous confirmation");
   if(!CompanionWakeWords.confirms("sí",0.80153,true)||
      CompanionWakeWords.confirms("sí",0.80153,false)||CompanionWakeWords.confirms("ok",1,false)||
      CompanionWakeWords.confirms("sí",0.73,true)||CompanionWakeWords.confirms("sí",1.1,true))throw new AssertionError("Thresholds");
   if(!"no".equals(CompanionWakeWords.verdict("sí, no",0.94))||
      !"unclear".equals(CompanionWakeWords.verdict("no puedo respirar",1)))throw new AssertionError("Negation");
   System.out.println("OK · wake words and separate confirmation policy.");
 }
}
