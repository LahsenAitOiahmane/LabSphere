// Inert parser fixture illustrating safe primitive alternatives, not a runnable app.
class Negative {
  void examples(Connection database, Parser xml) throws Exception {
    MessageDigest.getInstance("SHA-256");
    Cipher.getInstance("AES/GCM/NoPadding");
    SSLContext.getInstance("TLSv1.3");
    xml.setFeature("http://xml.org/sax/features/external-general-entities", false);
    database.prepareStatement("select * from fixture where name=?").executeQuery();
  }
}
