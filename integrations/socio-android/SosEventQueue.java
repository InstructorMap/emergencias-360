package com.emp.emergencias;
import android.content.*;
import android.database.sqlite.*;
import android.database.Cursor;
import java.util.UUID;
final class SosEventQueue extends SQLiteOpenHelper {
 SosEventQueue(Context c){super(c,"emp-sos-events.db",null,1);}
 public void onCreate(SQLiteDatabase db){db.execSQL("CREATE TABLE events (id TEXT PRIMARY KEY, owner TEXT NOT NULL, detected_at INTEGER NOT NULL, acknowledged INTEGER NOT NULL DEFAULT 0)");}
 public void onUpgrade(SQLiteDatabase db,int old,int next){throw new IllegalStateException("Unsupported queue migration");}
 String enqueue(String owner){String id=UUID.randomUUID().toString();ContentValues v=new ContentValues();v.put("id",id);v.put("owner",owner);v.put("detected_at",System.currentTimeMillis());getWritableDatabase().insertOrThrow("events",null,v);return id;}
 int pending(String owner){try(Cursor c=getReadableDatabase().rawQuery("SELECT count(*) FROM events WHERE owner=? AND acknowledged=0",new String[]{owner})){return c.moveToFirst()?c.getInt(0):0;}}
}
