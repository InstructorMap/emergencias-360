package com.emp.emergencias;
public class CompanionWakeWordsTest {
 private static void expect(String phrase,String result){if(!result.equals(CompanionWakeWords.classify(phrase)))throw new AssertionError("Unexpected wake classification: "+phrase);}
 public static void main(String[] args){
   expect("Hola Compañía","wake");expect("compañía tres sesenta","wake");expect("llamar a EMP","wake");
   expect("auxilio","help");expect("necesito ayuda","help");expect("Me caí","help");expect("  no puedo respirar  ","help");
   expect("la compañía tiene oficinas","");expect("no necesito ayuda","");expect("[unk] auxilio","");expect("","");expect(null,"");
   System.out.println("OK: 12 wake-policy assertions, only notification/wake/help; never dispatch.");
 }
}
