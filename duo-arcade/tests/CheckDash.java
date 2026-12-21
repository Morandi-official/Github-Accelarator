package cn.twoplay.arcade;
import java.net.*;
import java.io.*;
import java.lang.reflect.*;
import java.nio.charset.*;
public class CheckDash {
    public static volatile int i = 3322;
    public static volatile String j;
    public static volatile ServerSocket k;
    public static volatile boolean l;
    static String request(String route,String extra,int code)throws Exception{
      try(Socket c=new Socket("127.0.0.1",i)){
        c.setSoTimeout(2500);
        c.getOutputStream().write((route+" HTTP/1.1\r\nHost: 127.0.0.1:"+i+"\r\n"+extra+"\r\n").getBytes(StandardCharsets.US_ASCII));
        InputStream in=c.getInputStream();
        ByteArrayOutputStream b=new ByteArrayOutputStream();
        int x;
        while((x=in.read())!=-1)b.write(x);
        String s=new String(b.toByteArray(),StandardCharsets.UTF_8);
        if(!s.startsWith("HTTP/1.1 "+code+" ")||s.contains("Access-Control-Allow-Origin"))throw new Error(route+" "+s);
        return s.substring(s.indexOf("\r\n\r\n")+4);
      }
    }
    static void eq(String x,String expected){if(!x.equals(expected))throw new Error(x+" expected "+expected);}
    static void ensure(boolean x){if(!x) throw new Error("condition false");}
    public static void main(String[] args)throws Exception{
      LoopbackDash d=new LoopbackDash(CheckDash.class);
      ensure(l&&i==0&&k==null);
      Field port=LoopbackDash.class.getDeclaredField("listener");port.setAccessible(true);
      for(int m=0;m<15;m++){
        try{
          d.start();
          ServerSocket s=(ServerSocket)port.get(d);
          ensure(l&&i>0&&i==s.getLocalPort()&&"127.0.0.1".equals(s.getInetAddress().getHostAddress()));
          eq(request("GET /video.mpd","",503),"");
          j="<MPD>测试</MPD>";
          eq(request("GET /video.mpd","",200),j);
          eq(request("HEAD /video.mpd","",200),"");
          eq(request("GET /video.mpd","Range: bytes=5-10\r\n",206),"测试");
          eq(request("GET /video.mpd","Range: bytes=11-\r\n",206),"</MPD>");
          eq(request("GET /video.mpd","Range: bytes=-6\r\n",206),"</MPD>");
          eq(request("GET /video.mpd","Range: bytes=100-\r\n",416),"");
          eq(request("GET /video.mpd","Range: bytes=11-1\r\n",416),"");
          eq(request("GET /video.mpd","Origin: https://www.bilibili.com\r\n",200),j);
          eq(request("GET /video.mpd","Origin: https://invalid.example\r\n",404),"");
          eq(request("GET /video.mpd","Sec-Fetch-Site: cross-site\r\n",404),"");
          eq(request("GET /anything.mpd","",404),"");
          eq(request("POST /video.mpd","",404),"");
          d.snapshot();
          int prev=i;
          i=3322;j=null;l=false;
          d.reconcile(true);
          ensure(l&&i==prev&&k==null);
          eq(request("GET /video.mpd","",200),"<MPD>测试</MPD>");
          d.stop();
          ensure(l&&i==0&&j==null&&s.isClosed());
        } finally {d.stop();}
      }
      System.out.println("Loopback 15 cycles, 210 HTTP requests (GET, HEAD, Range, status 404/416/503, CORS and path controls, overlap and release): OK");
    }
}
