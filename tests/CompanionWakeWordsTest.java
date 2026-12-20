package com.emp.emergencias;
public class CompanionWakeWordsTest {
 private static void expect(String phrase,String result){if(!result.equals(CompanionWakeWords.classify(phrase)))throw new AssertionError("Unexpected wake classification: "+phrase);}
 public static void main(String[] args){
   expect("Hola Compañía","wake");expect("compañía tres sesenta","wake");expect("llamar a EMP","wake");
   expect("auxilio","help");expect("necesito ayuda","help");expect("Me caí","help");expect("  no puedo respirar  ","help");
   expect("la compañía tiene oficinas","");expect("no necesito ayuda","");expect("[unk] auxilio","");expect("","");expect(null,"");
   expect("Clara","wake");expect("hola Clara","wake");expect("sí","");
   for(String text:new String[]{"si","sí","sí enviar alerta","sí necesito ayuda"})
    if(!CompanionWakeWords.confirms(text,0.97,true))throw new AssertionError(text);
   for(String text:new String[]{"no","no si","sí ya la tomé","auxilio","si no","[unk]","necesito ayuda",""})
    if(CompanionWakeWords.confirms(text,1,true))throw new AssertionError(text);
   if(CompanionWakeWords.confirms("sí",0.6,true)||CompanionWakeWords.confirms("sí",Double.NaN,true)
      ||CompanionWakeWords.confirms("sí enviar alerta",1,false))throw new AssertionError("Ambiguous confirmation");
   System.out.println("OK · wake words and separate confirmation policy.");
 }
}
