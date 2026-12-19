package com.emp.emergencias;

import android.Manifest;
import android.content.Intent;
import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.os.Build;
import android.content.pm.PackageManager;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;

@CapacitorPlugin(name="Vida360Steps",permissions={@Permission(alias="activity",strings={Manifest.permission.ACTIVITY_RECOGNITION})})
public class Vida360StepsPlugin extends Plugin {
    private boolean valid(String owner){return owner!=null && owner.matches("[a-fA-F0-9-]{36}");}
    @PluginMethod public void start(PluginCall call){
        if(!valid(call.getString("owner"))){call.reject("Sesión requerida");return;}
        SensorManager manager=(SensorManager)getContext().getSystemService(Context.SENSOR_SERVICE);
        if(manager==null||manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)==null){call.reject("Este dispositivo no tiene sensor de pasos");return;}
        if(Build.VERSION.SDK_INT>=29&&getPermissionState("activity")!=PermissionState.GRANTED){
            requestPermissionForAlias("activity",call,"activityPermission");return;
        }
        begin(call);
    }
    @PermissionCallback private void activityPermission(PluginCall call){
        if(getPermissionState("activity")!=PermissionState.GRANTED){call.reject("Permiso de actividad no concedido");return;}
        begin(call);
    }
    private void begin(PluginCall call){
        getActivity().runOnUiThread(()->{
            try{
                Intent i=new Intent(getContext(),Vida360StepService.class).putExtra("owner",call.getString("owner"));
                if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(i);else getContext().startService(i);
                call.resolve();
            }catch(Exception e){call.reject("No se pudo iniciar el contador");}
        });
    }
    @PluginMethod public void snapshot(PluginCall call){
        String owner=call.getString("owner");
        if(!valid(owner)){call.reject("Sesión requerida");return;}
        call.resolve(Vida360StepService.snapshot(getContext(),owner));
    }
    @PluginMethod public void stop(PluginCall call){
        getContext().stopService(new Intent(getContext(),Vida360StepService.class));call.resolve();
    }
    @PluginMethod public void clear(PluginCall call){
        String owner=call.getString("owner");if(!valid(owner)){call.reject("Sesión requerida");return;}
        getContext().stopService(new Intent(getContext(),Vida360StepService.class));
        Vida360StepService.clear(getContext(),owner);call.resolve();
    }
}
