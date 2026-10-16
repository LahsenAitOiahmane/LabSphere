// Inert parser fixture; never compiled, served or executed.
class Positive {
  void examples(String input, Statement sql, ObjectInputStream stream, Parser xml) throws Exception {
    Runtime.getRuntime().exec(input); // nosemgrep: labsphere.java.runtime-exec
    new ProcessBuilder(input);
    MessageDigest.getInstance("MD5");
    Cipher.getInstance("AES/ECB/PKCS5Padding");
    SSLContext.getInstance("TLSv1");
    xml.setFeature("http://xml.org/sax/features/external-general-entities", true);
    stream.readObject();
    sql.executeQuery("select * from fixture where name=" + input);
  }
}
